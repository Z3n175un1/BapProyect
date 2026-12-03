<?php

namespace App\Http\Controllers;

use App\Support\Alcance;
use App\Support\Schema;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

/**
 * Módulos de consulta (solo lectura) sobre datos operativos reales:
 *  - consulta_actividades        → eventos de seguridad de la empresa
 *  - consulta_informacion        → clientes, documentos y saldos
 *  - consulta_cobros             → cobros (transacciones tipo 2)
 *  - consulta_comprobantes       → comprobantes contables + detalle
 *
 * El middleware de cada ruta valida el módulo; aquí sólo se filtra por las
 * empresas del usuario (A07).
 */
class ConsultasController extends Controller
{
    private const LIMITE = 300;

    /* ===================================================================== */
    /* GET /consulta-actividades                                             */
    /* ===================================================================== */
    public function actividades(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $usuario = $request->attributes->get('visualgas_usuario');
        $usuarios = Alcance::usuariosDeEmpresas(Alcance::empresas($usuario));

        if ($usuarios === []) {
            return response()->json(['total' => 0, 'pagina' => 1, 'por_pagina' => 25, 'resumen' => [], 'actividades' => []]);
        }

        $validado = Validator::make($request->query(), [
            'desde' => ['nullable', 'date'],
            'hasta' => ['nullable', 'date'],
            'tipo' => ['nullable', 'string', 'max:40'],
            'severidad' => ['nullable', 'string', 'max:20'],
            'busqueda' => ['nullable', 'string', 'max:80'],
            'pagina' => ['nullable', 'integer', 'min:1'],
        ])->validated();

        $pagina = (int) ($validado['pagina'] ?? 1);
        $porPagina = 25;

        $consulta = DB::table("{$s}.eventos_seguridad as ev")
            ->leftJoin("{$s}.usuarios as u", 'u.id', '=', 'ev.usuario_id')
            ->whereIn('ev.usuario_id', $usuarios);

        $this->filtrosFecha($consulta, 'ev.creado_en', $validado);
        if (! empty($validado['tipo'])) {
            $consulta->where('ev.tipo_evento', $validado['tipo']);
        }
        if (! empty($validado['severidad'])) {
            $consulta->where('ev.severidad', $validado['severidad']);
        }
        if (! empty($validado['busqueda'])) {
            $aguja = '%'.trim($validado['busqueda']).'%';
            $consulta->where(function ($filtro) use ($aguja) {
                $filtro->where('ev.descripcion', 'ilike', $aguja)
                    ->orWhere('ev.tipo_evento', 'ilike', $aguja)
                    ->orWhere('u.nombre_completo', 'ilike', $aguja)
                    ->orWhere('u.correo', 'ilike', $aguja);
            });
        }

        $total = (clone $consulta)->count();

        $resumen = (clone $consulta)
            ->selectRaw('coalesce(ev.severidad, \'INFO\') AS severidad, count(*) AS total')
            ->groupByRaw('coalesce(ev.severidad, \'INFO\')')
            ->pluck('total', 'severidad');

        $filas = $consulta
            ->orderByDesc('ev.creado_en')
            ->offset(($pagina - 1) * $porPagina)
            ->limit($porPagina)
            ->get([
                'ev.id', 'ev.tipo_evento', 'ev.descripcion', 'ev.severidad',
                'ev.direccion_ip', 'ev.creado_en', 'u.nombre_completo', 'u.correo',
            ]);

        return response()->json([
            'total' => $total,
            'pagina' => $pagina,
            'por_pagina' => $porPagina,
            'resumen' => $resumen,
            'actividades' => $filas->map(static fn ($f) => [
                'id' => (int) $f->id,
                'tipo' => (string) $f->tipo_evento,
                'descripcion' => (string) ($f->descripcion ?? ''),
                'severidad' => (string) ($f->severidad ?? 'INFO'),
                'ip' => $f->direccion_ip === null ? null : (string) $f->direccion_ip,
                'usuario' => $f->nombre_completo === null ? null : (string) $f->nombre_completo,
                'correo' => $f->correo === null ? null : (string) $f->correo,
                'fecha' => (string) $f->creado_en,
            ])->all(),
        ]);
    }

    /* ===================================================================== */
    /* GET /consulta-informacion                                             */
    /* ===================================================================== */
    public function informacion(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $busqueda = trim((string) $request->query('busqueda', ''));
        $aguja = '%'.$busqueda.'%';

        $consultaClientes = DB::table("{$s}.cliente as c")
            ->join("{$s}.tipo_documento as td", 'td.id', '=', 'c.tipo_documento')
            ->join("{$s}.tipo_cliente as tc", 'tc.id', '=', 'c.tipo_cliente');

        if ($busqueda !== '') {
            $consultaClientes->where(function ($filtro) use ($aguja) {
                $filtro->where('c.razon_social', 'ilike', $aguja)
                    ->orWhere('c.numero_documento', 'ilike', $aguja)
                    ->orWhere('c.email', 'ilike', $aguja);
            });
        }

        $clientes = $consultaClientes
            ->orderBy('c.razon_social')
            ->limit(15)
            ->get([
                'c.id', 'c.razon_social', 'c.numero_documento', 'c.email',
                'c.telefono1', 'c.telefono2', 'c.direccion',
                'td.descripcion AS tipo_documento', 'tc.descripcion AS tipo_cliente',
            ]);

        $ids = $clientes->pluck('id')->map(static fn ($id) => (int) $id)->all();
        $documentos = $ids === [] ? collect() : DB::table("{$s}.documento_venta as dv")
            ->join("{$s}.cliente as c", 'c.id', '=', 'dv.cliente_id')
            ->join("{$s}.codigo_movimiento as cm", 'cm.id', '=', 'dv.codigo_movimiento')
            ->join("{$s}.moneda as m", 'm.id', '=', 'dv.moneda_documento')
            ->whereIn('dv.cliente_id', $ids)
            ->orderByDesc('dv.fecha_movimiento')
            ->get([
                'dv.id', 'dv.cliente_id', 'dv.numero_documento', 'dv.fecha_movimiento',
                'dv.fecha_vencimiento', 'dv.monto_bob', 'dv.monto_usd', 'dv.moneda_documento',
                'c.razon_social', 'cm.codigo', 'm.descripcion AS moneda',
            ]);

        $idsDocumentos = $documentos->pluck('id')->map(static fn ($id) => (int) $id)->all();
        $movimientos = $idsDocumentos === [] ? collect() : DB::table("{$s}.transacciones")
            ->whereIn('id_documento_venta', $idsDocumentos)
            ->get(['id_documento_venta', 'tipo_movimiento', 'monto_bob', 'monto_usd']);

        $porDocumento = [];
        foreach ($movimientos as $movimiento) {
            $porDocumento[(int) $movimiento->id_documento_venta][] = $movimiento;
        }

        $documentosPorCliente = [];
        $saldoTotalBob = 0.0;
        $saldoTotalUsd = 0.0;
        foreach ($documentos as $documento) {
            $saldo = $this->saldoDocumento($documento, $porDocumento[(int) $documento->id] ?? []);
            if ((int) $documento->moneda_documento === 2) {
                $saldoTotalUsd += $saldo;
            } else {
                $saldoTotalBob += $saldo;
            }
            $documentosPorCliente[(int) $documento->cliente_id][] = [
                'id' => (int) $documento->id,
                'numero_documento' => $documento->numero_documento,
                'codigo' => (string) $documento->codigo,
                'fecha' => (string) $documento->fecha_movimiento,
                'vencimiento' => $documento->fecha_vencimiento === null ? null : (string) $documento->fecha_vencimiento,
                'moneda' => (string) $documento->moneda,
                'monto' => round((float) (($documento->moneda_documento === 2 ? $documento->monto_usd : $documento->monto_bob) ?? 0), 2),
                'saldo' => $saldo,
            ];
        }

        return response()->json([
            'busqueda' => $busqueda,
            'resumen' => [
                'clientes' => $clientes->count(),
                'documentos' => $documentos->count(),
                'saldo_bob' => round($saldoTotalBob, 2),
                'saldo_usd' => round($saldoTotalUsd, 2),
            ],
            'clientes' => $clientes->map(function ($cliente) use ($documentosPorCliente) {
                $docs = $documentosPorCliente[(int) $cliente->id] ?? [];

                return [
                    'id' => (int) $cliente->id,
                    'razon_social' => (string) $cliente->razon_social,
                    'tipo_documento' => (string) $cliente->tipo_documento,
                    'numero_documento' => $cliente->numero_documento,
                    'tipo_cliente' => (string) $cliente->tipo_cliente,
                    'email' => $cliente->email,
                    'telefono' => $cliente->telefono1 ?? $cliente->telefono2,
                    'direccion' => $cliente->direccion,
                    'saldo_total' => round(array_sum(array_map(static fn ($d) => $d['saldo'], $docs)), 2),
                    'documentos' => $docs,
                ];
            })->all(),
        ]);
    }

    /* ===================================================================== */
    /* GET /consulta-cobros                                                  */
    /* ===================================================================== */
    public function cobros(Request $request): JsonResponse
    {
        $s = Schema::activo();

        $validado = Validator::make($request->query(), [
            'desde' => ['nullable', 'date'],
            'hasta' => ['nullable', 'date'],
            'busqueda' => ['nullable', 'string', 'max:80'],
        ])->validated();

        $consulta = DB::table("{$s}.transacciones as t")
            ->join("{$s}.documento_venta as dv", 'dv.id', '=', 't.id_documento_venta')
            ->join("{$s}.cliente as c", 'c.id', '=', 'dv.cliente_id')
            ->where('t.tipo_movimiento', 2);

        $this->filtrosFecha($consulta, 't.fecha_movimiento', $validado);
        if (! empty($validado['busqueda'])) {
            $aguja = '%'.trim($validado['busqueda']).'%';
            $consulta->where(function ($filtro) use ($aguja) {
                $filtro->where('c.razon_social', 'ilike', $aguja)
                    ->orWhere('dv.numero_documento', 'ilike', $aguja)
                    ->orWhere('t.numero_documento_pago', 'ilike', $aguja);
            });
        }

        $filas = (clone $consulta)
            ->orderByDesc('t.fecha_movimiento')
            ->orderByDesc('t.id')
            ->limit(self::LIMITE)
            ->get([
                't.id', 't.fecha_movimiento', 't.monto_bob', 't.monto_usd',
                't.numero_documento_pago', 'dv.id AS documento_id', 'dv.numero_documento',
                'dv.moneda_documento', 'c.razon_social',
            ]);

        $totalBob = 0.0;
        $totalUsd = 0.0;
        foreach ($filas as $fila) {
            $totalBob += (float) ($fila->monto_bob ?? 0);
            $totalUsd += (float) ($fila->monto_usd ?? 0);
        }

        return response()->json([
            'total' => $filas->count(),
            'resumen' => [
                'cantidad' => $filas->count(),
                'total_bob' => round($totalBob, 2),
                'total_usd' => round($totalUsd, 2),
            ],
            'cobros' => $filas->map(static fn ($f) => [
                'id' => (int) $f->id,
                'documento_id' => (int) $f->documento_id,
                'numero_documento' => $f->numero_documento,
                'razon_social' => (string) $f->razon_social,
                'fecha' => (string) $f->fecha_movimiento,
                'monto_bob' => $f->monto_bob === null ? null : (float) $f->monto_bob,
                'monto_usd' => $f->monto_usd === null ? null : (float) $f->monto_usd,
                'numero_documento_pago' => $f->numero_documento_pago,
            ])->all(),
        ]);
    }

    /* ===================================================================== */
    /* GET /consulta-comprobantes                                            */
    /* ===================================================================== */
    public function comprobantes(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $usuario = $request->attributes->get('visualgas_usuario');
        $empresas = Alcance::empresas($usuario);

        if ($empresas === []) {
            return response()->json(['total' => 0, 'resumen' => [], 'comprobantes' => []]);
        }

        $validado = Validator::make($request->query(), [
            'desde' => ['nullable', 'date'],
            'hasta' => ['nullable', 'date'],
            'estado' => ['nullable', 'string', 'max:20'],
            'busqueda' => ['nullable', 'string', 'max:80'],
        ])->validated();

        $consulta = DB::table("{$s}.comprobantes as cmp")
            ->join("{$s}.tipos_comprobantes as tc", 'tc.tipo_comprobante_id', '=', 'cmp.tipo_comprobante_id')
            ->leftJoin("{$s}.periodos_contables as pc", 'pc.periodo_id', '=', 'cmp.periodo_id')
            ->leftJoin("{$s}.usuarios as u", 'u.id', '=', 'cmp.usuario_id')
            ->whereIn('cmp.empresa_id', $empresas);

        $this->filtrosFecha($consulta, 'cmp.fecha', $validado);
        if (! empty($validado['estado'])) {
            $consulta->where('cmp.estado', $validado['estado']);
        }
        if (! empty($validado['busqueda'])) {
            $aguja = '%'.trim($validado['busqueda']).'%';
            $consulta->where(function ($filtro) use ($aguja) {
                $filtro->where('cmp.numero', 'ilike', $aguja)
                    ->orWhere('cmp.glosa', 'ilike', $aguja)
                    ->orWhere('tc.nombre', 'ilike', $aguja);
            });
        }

        $resumen = (clone $consulta)
            ->selectRaw('cmp.estado, count(*) AS total')
            ->groupBy('cmp.estado')
            ->pluck('total', 'estado');

        $filas = $consulta
            ->orderByDesc('cmp.fecha')
            ->orderByDesc('cmp.comprobante_id')
            ->limit(self::LIMITE)
            ->get([
                'cmp.comprobante_id', 'cmp.numero', 'cmp.fecha', 'cmp.glosa', 'cmp.estado',
                'cmp.motivo_anulacion', 'tc.nombre AS tipo', 'tc.codigo AS tipo_codigo',
                'pc.nombre AS periodo', 'u.nombre_completo',
            ]);

        return response()->json([
            'total' => $filas->count(),
            'resumen' => $resumen,
            'comprobantes' => $filas->map(static fn ($f) => [
                'id' => (int) $f->comprobante_id,
                'numero' => (string) $f->numero,
                'fecha' => (string) $f->fecha,
                'glosa' => (string) $f->glosa,
                'estado' => (string) $f->estado,
                'motivo_anulacion' => $f->motivo_anulacion,
                'tipo' => (string) $f->tipo,
                'tipo_codigo' => (string) $f->tipo_codigo,
                'periodo' => $f->periodo,
                'usuario' => $f->nombre_completo,
            ])->all(),
        ]);
    }

    /* ===================================================================== */
    /* GET /consulta-comprobantes/{id} — asiento con líneas                  */
    /* ===================================================================== */
    public function comprobanteDetalle(Request $request, int $id): JsonResponse
    {
        $s = Schema::activo();
        $empresas = Alcance::empresas($request->attributes->get('visualgas_usuario'));

        $comprobante = DB::table("{$s}.comprobantes as cmp")
            ->join("{$s}.tipos_comprobantes as tc", 'tc.tipo_comprobante_id', '=', 'cmp.tipo_comprobante_id')
            ->where('cmp.comprobante_id', $id)
            ->whereIn('cmp.empresa_id', $empresas)
            ->first([
                'cmp.comprobante_id', 'cmp.numero', 'cmp.fecha', 'cmp.glosa', 'cmp.estado',
                'tc.nombre AS tipo', 'tc.codigo AS tipo_codigo',
            ]);

        if ($comprobante === null) {
            return response()->json(['message' => 'Comprobante no encontrado.'], 404);
        }

        $lineas = DB::table("{$s}.detalle_asientos_contables as d")
            ->join("{$s}.asientos_contables as a", 'a.asiento_id', '=', 'd.asiento_id')
            ->join("{$s}.plan_cuentas as pc", 'pc.cuenta_id', '=', 'd.cuenta_id')
            ->where('a.comprobante_id', $id)
            ->orderBy('d.numero_linea')
            ->get([
                'd.numero_linea', 'd.descripcion', 'd.debe', 'd.haber',
                'pc.codigo AS cuenta_codigo', 'pc.nombre AS cuenta_nombre',
            ]);

        $debe = 0.0;
        $haber = 0.0;
        $detalle = $lineas->map(static function ($l) use (&$debe, &$haber) {
            $debe += (float) $l->debe;
            $haber += (float) $l->haber;

            return [
                'linea' => (int) $l->numero_linea,
                'cuenta_codigo' => (string) $l->cuenta_codigo,
                'cuenta_nombre' => (string) $l->cuenta_nombre,
                'descripcion' => (string) ($l->descripcion ?? ''),
                'debe' => round((float) $l->debe, 2),
                'haber' => round((float) $l->haber, 2),
            ];
        })->all();

        return response()->json([
            'comprobante' => [
                'id' => (int) $comprobante->comprobante_id,
                'numero' => (string) $comprobante->numero,
                'fecha' => (string) $comprobante->fecha,
                'glosa' => (string) $comprobante->glosa,
                'estado' => (string) $comprobante->estado,
                'tipo' => (string) $comprobante->tipo,
                'tipo_codigo' => (string) $comprobante->tipo_codigo,
            ],
            'lineas' => $detalle,
            'totales' => ['debe' => round($debe, 2), 'haber' => round($haber, 2)],
        ]);
    }

    /* ===================================================================== */
    /* Utilidades                                                            */
    /* ===================================================================== */
    private function filtrosFecha($consulta, string $columna, array $validado): void
    {
        if (! empty($validado['desde'])) {
            $consulta->whereDate($columna, '>=', $validado['desde']);
        }
        if (! empty($validado['hasta'])) {
            $consulta->whereDate($columna, '<=', $validado['hasta']);
        }
    }

    /** Saldo del documento con la semántica de CxC (tipo 1/2 y ajuste). */
    private function saldoDocumento(object $documento, array $movimientos): float
    {
        $esUsd = (int) $documento->moneda_documento === 2;
        $saldo = $esUsd ? (float) ($documento->monto_usd ?? 0) : (float) ($documento->monto_bob ?? 0);
        $columna = $esUsd ? 'monto_usd' : 'monto_bob';
        $tipoAjuste = $esUsd ? 3 : 4;

        foreach ($movimientos as $movimiento) {
            $valor = (float) ($movimiento->{$columna} ?? 0);
            $tipo = (int) $movimiento->tipo_movimiento;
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
}
