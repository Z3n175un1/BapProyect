<?php

namespace App\Http\Controllers;

use App\Support\Schema;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

/**
 * Módulo `gestion_cobros` — CUENTAS POR COBRAR (cartera).
 *
 * DDL del dueño (16/11): documento_venta (facturas/notas de débito por
 * cliente, en BOB o USD) + transacciones (cobros y ajustes por documento).
 *
 * Semántica de tipo_movimiento en transacciones:
 *   1 = SUMA / DEBE            → cargo adicional (mora, intereses…)
 *   2 = RESTA / HABER          → cobro que reduce el saldo
 *   3 = AJUSTE USD             → ajuste (positivo o negativo) en USD
 *   4 = AJUSTE BOB             → ajuste (positivo o negativo) en BOB
 *
 * Saldo del documento (en la moneda del documento):
 *   monto + Σ(tipo 1) + Σ(ajuste de la moneda) − Σ(tipo 2)
 *
 * Sin fecha de vencimiento en el DDL original: el dueño acordó (16/11) agregar
 * `fecha_vencimiento` (nullable) a documento_venta; con saldo > 0 y vencimiento
 * pasado el documento se marca VENCIDO con días de atraso.
 */
class CxcController extends Controller
{
    private const LIMITE_LISTA = 300;

    /* ===================================================================== */
    /* GET /api/cxc/catalogos — clientes, códigos, monedas, tipos de mov.     */
    /* ===================================================================== */
    public function catalogos(): JsonResponse
    {
        return response()->json([
            'clientes' => DB::table(Schema::t('cliente').' as c')
                ->join(Schema::t('tipo_documento').' as td', 'td.id', '=', 'c.tipo_documento')
                ->join(Schema::t('tipo_cliente').' as tc', 'tc.id', '=', 'c.tipo_cliente')
                ->orderBy('c.razon_social')
                ->get([
                    'c.id', 'c.razon_social', 'td.descripcion AS tipo_documento',
                    'c.numero_documento', 'tc.descripcion AS tipo_cliente',
                ])->all(),
            'codigos_movimiento' => DB::table(Schema::t('codigo_movimiento'))
                ->orderBy('id')->get(['id', 'codigo', 'descripcion'])->all(),
            'monedas' => DB::table(Schema::t('moneda'))
                ->orderBy('id')->get(['id', 'descripcion'])->all(),
            'tipos_movimiento' => DB::table(Schema::t('tipo_movimiento'))
                ->orderBy('id')->get(['id', 'descripcion'])->all(),
        ]);
    }

    /* ===================================================================== */
    /* GET /api/cxc — documentos con saldo, estado y antigüedad              */
    /* ===================================================================== */
    public function listar(Request $request): JsonResponse
    {
        $validado = Validator::make($request->query(), [
            'busqueda' => ['nullable', 'string', 'max:80'],
            'desde' => ['nullable', 'date'],
            'hasta' => ['nullable', 'date'],
            'estado' => ['nullable', 'in:PENDIENTE,PARCIAL,SALDADO,VENCIDO'],
        ])->validated() + [
            'busqueda' => trim((string) $request->query('busqueda', '')),
            'desde' => null,
            'hasta' => null,
            'estado' => null,
        ];

        $consulta = DB::table(Schema::t('documento_venta').' as dv')
            ->join(Schema::t('cliente').' as c', 'c.id', '=', 'dv.cliente_id')
            ->join(Schema::t('codigo_movimiento').' as cm', 'cm.id', '=', 'dv.codigo_movimiento')
            ->join(Schema::t('moneda').' as m', 'm.id', '=', 'dv.moneda_documento')
            ->orderByDesc('dv.id')
            ->limit(self::LIMITE_LISTA);

        if ($validado['busqueda'] !== '') {
            $aguja = '%'.$validado['busqueda'].'%';
            $consulta->where(function ($filtro) use ($aguja) {
                $filtro->where('c.razon_social', 'ilike', $aguja)
                    ->orWhere('dv.numero_documento', 'ilike', $aguja);
            });
        }

        if ($validado['desde'] !== null && $validado['desde'] !== '') {
            $consulta->whereDate('dv.fecha_movimiento', '>=', $validado['desde']);
        }
        if ($validado['hasta'] !== null && $validado['hasta'] !== '') {
            $consulta->whereDate('dv.fecha_movimiento', '<=', $validado['hasta']);
        }

        $documentos = $consulta->get([
            'dv.id', 'dv.cliente_id', 'c.razon_social', 'dv.codigo_movimiento',
            'cm.codigo', 'cm.descripcion AS codigo_descripcion', 'dv.fecha_movimiento',
            'dv.fecha_vencimiento',
            'dv.numero_documento', 'dv.monto_bob', 'dv.monto_usd',
            'dv.moneda_documento', 'm.descripcion AS moneda',
        ])->all();

        $ids = array_map(static fn (object $d) => (int) $d->id, $documentos);

        /* Movimientos de todos los documentos listados, agrupados en PHP. */
        $movimientos = $ids === [] ? [] : DB::table(Schema::t('transacciones'))
            ->whereIn('id_documento_venta', $ids)
            ->orderBy('fecha_movimiento')
            ->get([
                'id', 'id_documento_venta', 'tipo_movimiento', 'monto_bob', 'monto_usd',
                'fecha_movimiento', 'numero_documento_pago',
            ])->all();

        $porDocumento = [];
        foreach ($movimientos as $mov) {
            $porDocumento[(int) $mov->id_documento_venta][] = $mov;
        }

        $hoy = now()->startOfDay();

        $mapeados = array_map(
            fn (object $d) => $this->aDocumento($d, $porDocumento[(int) $d->id] ?? [], $hoy),
            $documentos
        );

        if ($validado['estado'] !== null && $validado['estado'] !== '') {
            $mapeados = array_values(array_filter(
                $mapeados,
                static fn (array $d) => $validado['estado'] === 'VENCIDO'
                    ? $d['vencido'] === true
                    : $d['estado'] === $validado['estado']
            ));
        }

        $visibles = array_flip(array_map(static fn (array $d) => $d['id'], $mapeados));
        $documentosFiltrados = array_values(array_filter(
            $documentos,
            static fn (object $d) => isset($visibles[(int) $d->id])
        ));

        return response()->json([
            'total' => count($mapeados),
            'resumen' => $this->resumen($documentosFiltrados, $porDocumento, $hoy),
            'documentos' => $mapeados,
        ]);
    }

    /* ===================================================================== */
    /* GET /api/cxc/{id} — detalle del documento con su historial            */
    /* ===================================================================== */
    public function detalle(int $id): JsonResponse
    {
        $documento = DB::table(Schema::t('documento_venta').' as dv')
            ->join(Schema::t('cliente').' as c', 'c.id', '=', 'dv.cliente_id')
            ->join(Schema::t('codigo_movimiento').' as cm', 'cm.id', '=', 'dv.codigo_movimiento')
            ->join(Schema::t('moneda').' as m', 'm.id', '=', 'dv.moneda_documento')
            ->where('dv.id', $id)
            ->first([
                'dv.id', 'dv.cliente_id', 'c.razon_social', 'dv.codigo_movimiento',
                'cm.codigo', 'cm.descripcion AS codigo_descripcion', 'dv.fecha_movimiento',
                'dv.fecha_vencimiento',
                'dv.numero_documento', 'dv.monto_bob', 'dv.monto_usd',
                'dv.moneda_documento', 'm.descripcion AS moneda',
            ]);

        if ($documento === null) {
            return response()->json(['message' => 'Documento no encontrado.'], 404);
        }

        $movimientos = DB::table(Schema::t('transacciones'))
            ->where('id_documento_venta', $id)
            ->orderBy('fecha_movimiento')
            ->get([
                'id', 'id_documento_venta', 'tipo_movimiento', 'monto_bob', 'monto_usd',
                'fecha_movimiento', 'numero_documento_pago',
            ])->all();

        return response()->json([
            'documento' => $this->aDocumento($documento, $movimientos, now()->startOfDay()),
        ]);
    }

    /* ===================================================================== */
    /* POST /api/cxc — registrar documento de venta                          */
    /* ===================================================================== */
    public function crear(Request $request): JsonResponse
    {
        $validado = $this->validarDocumento($request);

        $id = DB::table(Schema::t('documento_venta'))->insertGetId([
            'cliente_id' => $validado['cliente_id'],
            'codigo_movimiento' => $validado['codigo_movimiento'],
            'fecha_movimiento' => $validado['fecha_movimiento'],
            'fecha_vencimiento' => $validado['fecha_vencimiento'],
            'numero_documento' => $validado['numero_documento'],
            'monto_bob' => $validado['monto_bob'],
            'monto_usd' => $validado['monto_usd'],
            'moneda_documento' => $validado['moneda_documento'],
        ], 'id');

        return response()->json([
            'message' => 'Documento de venta registrado correctamente.',
            'documento_id' => (int) $id,
        ], 201);
    }

    /* ===================================================================== */
    /* PUT /api/cxc/{id} — editar documento (payload completo)               */
    /* ===================================================================== */
    public function editar(Request $request, int $id): JsonResponse
    {
        $existe = DB::table(Schema::t('documento_venta'))->where('id', $id)->exists();

        if (! $existe) {
            return response()->json(['message' => 'Documento no encontrado.'], 404);
        }

        $validado = $this->validarDocumento($request);

        DB::table(Schema::t('documento_venta'))->where('id', $id)->update([
            'cliente_id' => $validado['cliente_id'],
            'codigo_movimiento' => $validado['codigo_movimiento'],
            'fecha_movimiento' => $validado['fecha_movimiento'],
            'fecha_vencimiento' => $validado['fecha_vencimiento'],
            'numero_documento' => $validado['numero_documento'],
            'monto_bob' => $validado['monto_bob'],
            'monto_usd' => $validado['monto_usd'],
            'moneda_documento' => $validado['moneda_documento'],
        ]);

        return response()->json(['message' => 'Documento actualizado correctamente.']);
    }

    /* ===================================================================== */
    /* DELETE /api/cxc/{id} — solo si no tiene transacciones                 */
    /* ===================================================================== */
    public function eliminar(int $id): JsonResponse
    {
        $tieneMovimientos = DB::table(Schema::t('transacciones'))
            ->where('id_documento_venta', $id)->exists();

        if ($tieneMovimientos) {
            return response()->json([
                'message' => 'El documento tiene cobros o ajustes registrados: no se puede eliminar.',
            ], 409);
        }

        $eliminado = DB::table(Schema::t('documento_venta'))->where('id', $id)->delete();

        if (! $eliminado) {
            return response()->json(['message' => 'Documento no encontrado.'], 404);
        }

        return response()->json(['message' => 'Documento eliminado correctamente.']);
    }

    /* ===================================================================== */
    /* POST /api/cxc/{id}/transacciones — cobro / cargo / ajuste             */
    /* ===================================================================== */
    public function registrarMovimiento(Request $request, int $id): JsonResponse
    {
        $documento = DB::table(Schema::t('documento_venta'))->where('id', $id)->first();

        if ($documento === null) {
            return response()->json(['message' => 'Documento no encontrado.'], 404);
        }

        $validado = Validator::make($request->all(), [
            'tipo_movimiento' => ['required', 'integer', 'min:1', 'max:4'],
            'monto_bob' => ['nullable', 'numeric'],
            'monto_usd' => ['nullable', 'numeric'],
            'fecha_movimiento' => ['required', 'date'],
            'numero_documento_pago' => ['nullable', 'string', 'max:20'],
        ])->validated();
        $validado['numero_documento_pago'] = $validado['numero_documento_pago'] ?? null;

        $tipo = (int) $validado['tipo_movimiento'];

        /* FK tipo_movimiento (manual: el esquema calificado rompe exists:). */
        $tipoExiste = DB::table(Schema::t('tipo_movimiento'))
            ->where('id', $tipo)->exists();
        abort_unless($tipoExiste, 422, 'El tipo de movimiento indicado no existe.');

        $montoBob = isset($validado['monto_bob']) && $validado['monto_bob'] !== null
            ? round((float) $validado['monto_bob'], 2) : null;
        $montoUsd = isset($validado['monto_usd']) && $validado['monto_usd'] !== null
            ? round((float) $validado['monto_usd'], 2) : null;

        /* Cada tipo exige su moneda correspondiente. */
        if (in_array($tipo, [1, 2, 4], true) && $montoBob === null) {
            abort(422, 'Indica el monto en BOB.');
        }
        if (in_array($tipo, [3], true) && $montoUsd === null) {
            abort(422, 'Indica el monto en USD.');
        }
        if ($montoBob === null && $montoUsd === null) {
            abort(422, 'Indica el monto del movimiento.');
        }

        if ($tipo === 1 || $tipo === 2) {
            if ($montoBob !== null && $montoBob <= 0) {
                abort(422, 'El monto en BOB debe ser mayor a cero.');
            }
            if ($montoUsd !== null && $montoUsd <= 0) {
                abort(422, 'El monto en USD debe ser mayor a cero.');
            }
        }

        /* Ajustes (3/4) admiten negativo o positivo; cargos y cobros no. */

        /* El cobro (tipo 2) no puede superar el saldo pendiente. */
        if ($tipo === 2) {
            $saldo = $this->saldoPendiente($documento);
            $montoCobro = $documento->moneda_documento === 2 ? $montoUsd : $montoBob;

            if ($montoCobro !== null && $montoCobro > $saldo + 0.001) {
                abort(422, sprintf(
                    'El cobro supera el saldo pendiente (%.2f).',
                    $saldo
                ));
            }
        }

        $idMovimiento = DB::table(Schema::t('transacciones'))->insertGetId([
            'id_documento_venta' => $id,
            'tipo_movimiento' => $tipo,
            'monto_bob' => $montoBob,
            'monto_usd' => $montoUsd,
            'fecha_movimiento' => $validado['fecha_movimiento'],
            'numero_documento_pago' => $validado['numero_documento_pago'],
        ], 'id');

        return response()->json([
            'message' => 'Movimiento registrado correctamente.',
            'transaccion_id' => (int) $idMovimiento,
        ], 201);
    }

    /* ===================================================================== */
    /* Utilidades                                                            */
    /* ===================================================================== */
    private function validarDocumento(Request $request): array
    {
        /* Nota: no se usa exists: porque con esquema calificado Laravel
           interpretaría 'test' como nombre de conexión. */
        $validado = Validator::make($request->all(), [
            'cliente_id' => ['required', 'integer'],
            'codigo_movimiento' => ['required', 'integer'],
            'fecha_movimiento' => ['required', 'date'],
            'fecha_vencimiento' => ['nullable', 'date'],
            'numero_documento' => ['nullable', 'string', 'max:20'],
            'monto_bob' => ['nullable', 'numeric', 'min:0'],
            'monto_usd' => ['nullable', 'numeric', 'min:0'],
            'moneda_documento' => ['required', 'integer', 'in:1,2'],
        ])->validated();

        $validado['numero_documento'] = $validado['numero_documento'] ?? null;
        $validado['fecha_vencimiento'] = isset($validado['fecha_vencimiento']) ? $validado['fecha_vencimiento'] : null;

        $clienteExiste = DB::table(Schema::t('cliente'))
            ->where('id', $validado['cliente_id'])->exists();
        $codigoExiste = DB::table(Schema::t('codigo_movimiento'))
            ->where('id', $validado['codigo_movimiento'])->exists();

        abort_unless($clienteExiste, 422, 'El cliente indicado no existe.');
        abort_unless($codigoExiste, 422, 'El código de movimiento indicado no existe.');

        $montoBob = isset($validado['monto_bob']) ? round((float) $validado['monto_bob'], 2) : null;
        $montoUsd = isset($validado['monto_usd']) ? round((float) $validado['monto_usd'], 2) : null;

        if (($montoBob === null || $montoBob <= 0) && ($montoUsd === null || $montoUsd <= 0)) {
            abort(422, 'Indica el monto del documento (en BOB o USD).');
        }

        $validado['monto_bob'] = $montoBob;
        $validado['monto_usd'] = $montoUsd;

        return $validado;
    }

    /** Saldo pendiente en la moneda del documento (sumado desde la BD). */
    private function saldoPendiente(object $documento): float
    {
        $esUsd = (int) $documento->moneda_documento === 2;
        $monto = $esUsd ? (float) ($documento->monto_usd ?? 0) : (float) ($documento->monto_bob ?? 0);
        $colMonto = $esUsd ? 'monto_usd' : 'monto_bob';

        $movimientos = DB::table(Schema::t('transacciones'))
            ->where('id_documento_venta', $documento->id)
            ->get(['tipo_movimiento', $colMonto]);

        $saldo = $monto;
        foreach ($movimientos as $mov) {
            $valor = (float) ($mov->{$colMonto} ?? 0);
            $tipo = (int) $mov->tipo_movimiento;
            if ($tipo === 1 || $tipo === 2) {
                $saldo += $tipo === 1 ? $valor : -$valor;
            } elseif ($tipo === ($esUsd ? 3 : 4)) {
                $saldo += $valor;
            }
        }

        return round($saldo, 2);
    }

    /** KPIs de la cartera listada (en BOB; USD se lista aparte). */
    private function resumen(array $documentos, array $porDocumento, $hoy): array
    {
        $carteraBob = 0.0;
        $carteraUsd = 0.0;
        $cobradoBob = 0.0;
        $cobradoUsd = 0.0;
        $documentosSaldados = 0;
        $vencidos = 0;
        $saldoVencidoBob = 0.0;
        $saldoVencidoUsd = 0.0;

        foreach ($documentos as $d) {
            $movs = $porDocumento[(int) $d->id] ?? [];
            $saldo = $this->saldoDe($d, $movs);
            if ($saldo <= 0.005) {
                $documentosSaldados++;
            }
            $esUsd = (int) $d->moneda_documento === 2;
            if ($d->fecha_vencimiento !== null && $saldo > 0.005) {
                $vencimiento = new \DateTimeImmutable((string) $d->fecha_vencimiento);
                if ($vencimiento < $hoy) {
                    $vencidos++;
                    if ($esUsd) {
                        $saldoVencidoUsd += $saldo;
                    } else {
                        $saldoVencidoBob += $saldo;
                    }
                }
            }
            $carteraBob += (float) ($d->monto_bob ?? 0);
            $carteraUsd += (float) ($d->monto_usd ?? 0);
            $cobradoBob += $this->sumaPor($movs, 2, 'monto_bob');
            $cobradoUsd += $this->sumaPor($movs, 2, 'monto_usd');
        }

        return [
            'documentos' => count($documentos),
            'saldados' => $documentosSaldados,
            'vencidos' => $vencidos,
            'saldo_vencido_bob' => round($saldoVencidoBob, 2),
            'saldo_vencido_usd' => round($saldoVencidoUsd, 2),
            'cartera_bob' => round($carteraBob, 2),
            'cartera_usd' => round($carteraUsd, 2),
            'cobrado_bob' => round($cobradoBob, 2),
            'cobrado_usd' => round($cobradoUsd, 2),
        ];
    }

    private function saldoDe(object $d, array $movimientos): float
    {
        $esUsd = (int) $d->moneda_documento === 2;
        $saldo = $esUsd ? (float) ($d->monto_usd ?? 0) : (float) ($d->monto_bob ?? 0);
        $colMonto = $esUsd ? 'monto_usd' : 'monto_bob';
        $tipoAjuste = $esUsd ? 3 : 4;

        foreach ($movimientos as $mov) {
            $valor = (float) ($mov->{$colMonto} ?? 0);
            $tipo = (int) $mov->tipo_movimiento;
            if ($tipo === 1) {
                $saldo += $valor;
            } elseif ($tipo === 2) {
                $saldo -= $valor;
            } elseif ($tipo === $tipoAjuste) {
                $saldo += $valor;
            }
        }

        return round($saldo, 2);
    }

    private function sumaPor(array $movimientos, int $tipo, string $columna): float
    {
        $suma = 0.0;
        foreach ($movimientos as $mov) {
            if ((int) $mov->tipo_movimiento === $tipo) {
                $suma += (float) ($mov->{$columna} ?? 0);
            }
        }

        return $suma;
    }

    /** Documento + historial + saldo/estado calculados. */
    private function aDocumento(object $d, array $movimientos, $hoy): array
    {
        $esUsd = (int) $d->moneda_documento === 2;
        $saldo = $this->saldoDe($d, $movimientos);
        $cobrado = $this->sumaPor($movimientos, 2, $esUsd ? 'monto_usd' : 'monto_bob');

        $estado = $saldo <= 0.005 ? 'SALDADO' : ($cobrado > 0 ? 'PARCIAL' : 'PENDIENTE');

        $fecha = new \DateTimeImmutable((string) $d->fecha_movimiento);
        $dias = (int) $hoy->diff($fecha)->days;

        /* Vencido: saldo > 0 y fecha de vencimiento ya pasada. */
        $vencido = false;
        $diasVencido = 0;
        if ($d->fecha_vencimiento !== null && $saldo > 0.005) {
            $vencimiento = new \DateTimeImmutable((string) $d->fecha_vencimiento);
            if ($vencimiento < $hoy) {
                $vencido = true;
                $diasVencido = (int) $hoy->diff($vencimiento)->days;
            }
        }

        return [
            'id' => (int) $d->id,
            'cliente_id' => (int) $d->cliente_id,
            'razon_social' => (string) $d->razon_social,
            'codigo_movimiento' => (int) $d->codigo_movimiento,
            'codigo' => (string) $d->codigo,
            'codigo_descripcion' => (string) $d->codigo_descripcion,
            'fecha_movimiento' => (string) $d->fecha_movimiento,
            'fecha_vencimiento' => $d->fecha_vencimiento === null ? null : (string) $d->fecha_vencimiento,
            'numero_documento' => $d->numero_documento,
            'monto_bob' => $d->monto_bob === null ? null : (float) $d->monto_bob,
            'monto_usd' => $d->monto_usd === null ? null : (float) $d->monto_usd,
            'moneda_documento' => (int) $d->moneda_documento,
            'moneda' => (string) $d->moneda,
            'cobrado' => round($cobrado, 2),
            'saldo' => $saldo,
            'estado' => $estado,
            'vencido' => $vencido,
            'dias_vencido' => $diasVencido,
            'dias_antiguedad' => $dias,
            'transacciones' => array_map(static fn (object $t) => [
                'id' => (int) $t->id,
                'tipo_movimiento' => (int) $t->tipo_movimiento,
                'monto_bob' => $t->monto_bob === null ? null : (float) $t->monto_bob,
                'monto_usd' => $t->monto_usd === null ? null : (float) $t->monto_usd,
                'fecha_movimiento' => (string) $t->fecha_movimiento,
                'numero_documento_pago' => $t->numero_documento_pago,
            ], $movimientos),
        ];
    }
}
