<?php

namespace App\Http\Controllers;

use App\Support\Schema;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Módulo `reporte_global` — reporte operativo unificado.
 *
 * Sintetiza en un solo documento las secciones operativas de la empresa
 * (cuentas por pagar, cuentas por cobrar, ventas, compras, cajas/bancos y
 * contabilidad). El usuario elige qué secciones incluir y un rango de fechas;
 * el resultado se puede ver en pantalla o descargar en PDF.
 *
 * El alcance de empresas se resuelve con `usuario_empresa` (mismo criterio
 * que el resto de módulos operativos).
 */
class ReporteGlobalController extends Controller
{
    private const SECCIONES = [
        'cuentas_por_pagar',
        'cuentas_por_cobrar',
        'ventas',
        'compras',
        'caja',
        'contabilidad',
    ];

    /* GET /api/reportes/global — datos del reporte (JSON). */
    public function resumen(Request $request): JsonResponse
    {
        return response()->json($this->datos($request));
    }

    /* GET /api/reportes/global/pdf — mismo reporte en PDF. */
    public function pdf(Request $request): mixed
    {
        $datos = $this->datos($request);

        $pdf = Pdf::loadView('pdf.reporte-global', [
            'datos' => $datos,
            'generado' => now()->format('d/m/Y H:i'),
        ])->setPaper('a4', 'landscape');

        return $pdf->download('reporte_global_visualgas.pdf');
    }

    /* ===================================================================== */
    /* Datos compartidos entre la vista JSON y el PDF                        */
    /* ===================================================================== */
    private function datos(Request $request): array
    {
        $s = Schema::activo();
        $usuario = $request->attributes->get('visualgas_usuario');
        $empresaIds = $this->empresaIds($usuario);

        $desde = $this->fecha($request->query('desde'));
        $hasta = $this->fecha($request->query('hasta'));
        $solicitadas = $this->seccionesSolicitadas($request->query('secciones'));

        $salida = [
            'filtros' => [
                'secciones' => $solicitadas,
                'desde' => $desde,
                'hasta' => $hasta,
                'empresas' => count($empresaIds),
            ],
            'secciones' => [],
        ];

        if (in_array('cuentas_por_pagar', $solicitadas, true)) {
            $salida['secciones']['cuentas_por_pagar'] = $this->cuentasPorPagar($s, $empresaIds, $desde, $hasta);
        }
        if (in_array('cuentas_por_cobrar', $solicitadas, true)) {
            $salida['secciones']['cuentas_por_cobrar'] = $this->cuentasPorCobrar($s, $desde, $hasta);
        }
        if (in_array('ventas', $solicitadas, true)) {
            $salida['secciones']['ventas'] = $this->ventas($s, $desde, $hasta);
        }
        if (in_array('compras', $solicitadas, true)) {
            $salida['secciones']['compras'] = $this->compras($s, $empresaIds, $desde, $hasta);
        }
        if (in_array('caja', $solicitadas, true)) {
            $salida['secciones']['caja'] = $this->caja($s, $empresaIds, $desde, $hasta);
        }
        if (in_array('contabilidad', $solicitadas, true)) {
            $salida['secciones']['contabilidad'] = $this->contabilidad($s, $empresaIds);
        }

        return $salida;
    }

    /* ===================================================================== */
    /* Cuentas por pagar                                                     */
    /* ===================================================================== */
    private function cuentasPorPagar(string $s, array $empresaIds, ?string $desde, ?string $hasta): array
    {
        $consulta = DB::table("{$s}.cuentas_por_pagar as c")
            ->leftJoin("{$s}.proveedores as p", 'p.id', '=', 'c.proveedor_id')
            ->whereIn('c.empresa_id', $empresaIds)
            ->orderByDesc('c.fecha')
            ->select([
                'c.id', 'c.fecha', 'c.fecha_vencimiento', 'c.numero_documento',
                'c.moneda', 'c.monto_bob', 'c.monto_usd', 'c.estado',
                'p.razon_social as proveedor',
                DB::raw("(SELECT COALESCE(SUM(pg.monto), 0) FROM {$s}.pagos_cuentas_por_pagar pg WHERE pg.cxp_id = c.id) AS pagado"),
            ]);

        $this->aplicarFechas($consulta, 'c.fecha', $desde, $hasta);

        $filas = [];
        $totalBob = 0.0;
        $pagadoBob = 0.0;
        $pendientes = 0;
        $pagadas = 0;

        foreach ($consulta->get() as $fila) {
            $esUsd = (int) $fila->moneda === 2;
            $total = $esUsd ? (float) ($fila->monto_usd ?? 0) : (float) ($fila->monto_bob ?? 0);
            $pagado = (float) $fila->pagado;
            $saldo = round($total - $pagado, 2);

            if (! $esUsd) {
                $totalBob += $total;
                $pagadoBob += $pagado;
            }

            $estado = strtoupper((string) $fila->estado);
            if ($estado === 'PAGADA' || $saldo <= 0.005) {
                $pagadas++;
            } else {
                $pendientes++;
            }

            $filas[] = [
                'id' => (int) $fila->id,
                'fecha' => (string) $fila->fecha,
                'fecha_vencimiento' => $fila->fecha_vencimiento === null ? null : (string) $fila->fecha_vencimiento,
                'numero_documento' => $fila->numero_documento,
                'proveedor' => $fila->proveedor ?? '—',
                'moneda' => $esUsd ? 'USD' : 'BOB',
                'total' => round($total, 2),
                'pagado' => round($pagado, 2),
                'saldo' => $saldo,
                'estado' => $estado,
            ];
        }

        return [
            'resumen' => [
                'documentos' => count($filas),
                'pendientes' => $pendientes,
                'pagadas' => $pagadas,
                'total_bob' => round($totalBob, 2),
                'pagado_bob' => round($pagadoBob, 2),
                'saldo_bob' => round($totalBob - $pagadoBob, 2),
            ],
            'filas' => $filas,
        ];
    }

    /* ===================================================================== */
    /* Cuentas por cobrar (documento_venta + transacciones)                  */
    /* ===================================================================== */
    private function cuentasPorCobrar(string $s, ?string $desde, ?string $hasta): array
    {
        $consulta = DB::table("{$s}.documento_venta as dv")
            ->join("{$s}.cliente as c", 'c.id', '=', 'dv.cliente_id')
            ->orderByDesc('dv.id')
            ->select([
                'dv.id', 'dv.fecha_movimiento', 'dv.fecha_vencimiento', 'dv.numero_documento',
                'dv.monto_bob', 'dv.monto_usd', 'dv.moneda_documento', 'c.razon_social as cliente',
            ]);

        $this->aplicarFechas($consulta, 'dv.fecha_movimiento', $desde, $hasta);

        $documentos = $consulta->get();
        $ids = $documentos->pluck('id')->all();

        $movimientos = $ids === [] ? collect() : DB::table("{$s}.transacciones")
            ->whereIn('id_documento_venta', $ids)
            ->get(['id_documento_venta', 'tipo_movimiento', 'monto_bob', 'monto_usd']);

        $porDocumento = [];
        foreach ($movimientos as $mov) {
            $porDocumento[(int) $mov->id_documento_venta][] = $mov;
        }

        $hoy = now()->startOfDay();
        $filas = [];
        $carteraBob = 0.0;
        $carteraUsd = 0.0;
        $cobradoBob = 0.0;
        $cobradoUsd = 0.0;
        $vencidos = 0;
        $saldados = 0;

        foreach ($documentos as $doc) {
            $esUsd = (int) $doc->moneda_documento === 2;
            $colMonto = $esUsd ? 'monto_usd' : 'monto_bob';
            $tipoAjuste = $esUsd ? 3 : 4;

            $saldo = (float) ($doc->{$colMonto} ?? 0);
            $cobrado = 0.0;
            foreach ($porDocumento[(int) $doc->id] ?? [] as $mov) {
                $valor = (float) ($mov->{$colMonto} ?? 0);
                $tipo = (int) $mov->tipo_movimiento;
                if ($tipo === 1) {
                    $saldo += $valor;
                } elseif ($tipo === 2) {
                    $saldo -= $valor;
                    $cobrado += $valor;
                } elseif ($tipo === $tipoAjuste) {
                    $saldo += $valor;
                }
            }
            $saldo = round($saldo, 2);

            $vencido = false;
            if ($doc->fecha_vencimiento !== null && $saldo > 0.005) {
                $vencido = new \DateTimeImmutable((string) $doc->fecha_vencimiento) < $hoy;
            }

            if ($saldo <= 0.005) {
                $saldados++;
            }
            if ($vencido) {
                $vencidos++;
            }

            if ($esUsd) {
                $carteraUsd += (float) ($doc->monto_usd ?? 0);
                $cobradoUsd += $cobrado;
            } else {
                $carteraBob += (float) ($doc->monto_bob ?? 0);
                $cobradoBob += $cobrado;
            }

            $filas[] = [
                'id' => (int) $doc->id,
                'fecha' => (string) $doc->fecha_movimiento,
                'fecha_vencimiento' => $doc->fecha_vencimiento === null ? null : (string) $doc->fecha_vencimiento,
                'numero_documento' => $doc->numero_documento,
                'cliente' => (string) $doc->cliente,
                'moneda' => $esUsd ? 'USD' : 'BOB',
                'total' => round((float) ($doc->{$colMonto} ?? 0), 2),
                'cobrado' => round($cobrado, 2),
                'saldo' => $saldo,
                'estado' => $saldo <= 0.005 ? 'SALDADO' : ($cobrado > 0 ? 'PARCIAL' : 'PENDIENTE'),
                'vencido' => $vencido,
            ];
        }

        return [
            'resumen' => [
                'documentos' => count($filas),
                'saldados' => $saldados,
                'vencidos' => $vencidos,
                'cartera_bob' => round($carteraBob, 2),
                'cartera_usd' => round($carteraUsd, 2),
                'cobrado_bob' => round($cobradoBob, 2),
                'cobrado_usd' => round($cobradoUsd, 2),
            ],
            'filas' => $filas,
        ];
    }

    /* ===================================================================== */
    /* Ventas (documentos emitidos, serie mensual)                           */
    /* ===================================================================== */
    private function ventas(string $s, ?string $desde, ?string $hasta): array
    {
        $consulta = DB::table("{$s}.documento_venta as dv");
        $this->aplicarFechas($consulta, 'dv.fecha_movimiento', $desde, $hasta);

        $documentos = $consulta->get(['id', 'fecha_movimiento', 'monto_bob', 'monto_usd', 'moneda_documento']);

        $totalBob = 0.0;
        $totalUsd = 0.0;
        $porMes = [];
        foreach ($documentos as $doc) {
            $esUsd = (int) $doc->moneda_documento === 2;
            $monto = $esUsd ? (float) ($doc->monto_usd ?? 0) : (float) ($doc->monto_bob ?? 0);
            if ($esUsd) {
                $totalUsd += $monto;
            } else {
                $totalBob += $monto;
            }

            $mes = (new \DateTimeImmutable((string) $doc->fecha_movimiento))->format('Y-m');
            $porMes[$mes] ??= ['mes' => $mes, 'documentos' => 0, 'total_bob' => 0.0, 'total_usd' => 0.0];
            $porMes[$mes]['documentos']++;
            if ($esUsd) {
                $porMes[$mes]['total_usd'] += $monto;
            } else {
                $porMes[$mes]['total_bob'] += $monto;
            }
        }

        ksort($porMes);

        return [
            'resumen' => [
                'documentos' => count($documentos),
                'total_bob' => round($totalBob, 2),
                'total_usd' => round($totalUsd, 2),
            ],
            'por_mes' => array_values(array_map(static fn (array $f) => [
                'mes' => $f['mes'],
                'documentos' => $f['documentos'],
                'total_bob' => round($f['total_bob'], 2),
                'total_usd' => round($f['total_usd'], 2),
            ], $porMes)),
        ];
    }

    /* ===================================================================== */
    /* Compras                                                               */
    /* ===================================================================== */
    private function compras(string $s, array $empresaIds, ?string $desde, ?string $hasta): array
    {
        $consulta = DB::table("{$s}.compras as c")
            ->leftJoin("{$s}.proveedores as p", 'p.id', '=', 'c.proveedor_id')
            ->whereIn('c.empresa_id', $empresaIds)
            ->orderByDesc('c.fecha')
            ->select([
                'c.id', 'c.fecha', 'c.numero_documento', 'c.tipo', 'c.moneda',
                'c.monto_bob', 'c.monto_usd', 'c.estado', 'p.razon_social as proveedor',
            ]);

        $this->aplicarFechas($consulta, 'c.fecha', $desde, $hasta);

        $filas = [];
        $totalBob = 0.0;
        $totalUsd = 0.0;
        $estados = ['PENDIENTE' => 0, 'PARCIAL' => 0, 'PAGADA' => 0];

        foreach ($consulta->get() as $fila) {
            $moneda = (int) $fila->moneda;
            $esUsd = $moneda === 2;
            $totalBob += (float) ($fila->monto_bob ?? 0);
            $totalUsd += (float) ($fila->monto_usd ?? 0);
            $estado = strtoupper((string) $fila->estado);
            if (array_key_exists($estado, $estados)) {
                $estados[$estado]++;
            }

            $filas[] = [
                'id' => (int) $fila->id,
                'fecha' => (string) $fila->fecha,
                'numero_documento' => $fila->numero_documento,
                'proveedor' => $fila->proveedor ?? '—',
                'tipo' => $fila->tipo,
                'moneda' => $esUsd ? 'USD' : 'BOB',
                'monto_bob' => $fila->monto_bob === null ? null : round((float) $fila->monto_bob, 2),
                'monto_usd' => $fila->monto_usd === null ? null : round((float) $fila->monto_usd, 2),
                'estado' => $estado,
            ];
        }

        return [
            'resumen' => [
                'compras' => count($filas),
                'total_bob' => round($totalBob, 2),
                'total_usd' => round($totalUsd, 2),
                'pendientes' => $estados['PENDIENTE'],
                'parciales' => $estados['PARCIAL'],
                'pagadas' => $estados['PAGADA'],
            ],
            'filas' => $filas,
        ];
    }

    /* ===================================================================== */
    /* Cajas y bancos                                                        */
    /* ===================================================================== */
    private function caja(string $s, array $empresaIds, ?string $desde, ?string $hasta): array
    {
        $consulta = DB::table("{$s}.movimientos_cajas_bancos as m")
            ->join("{$s}.cajas_bancos as cb", 'cb.id', '=', 'm.caja_id')
            ->whereIn('m.empresa_id', $empresaIds)
            ->orderByDesc('m.fecha')
            ->select(['m.id', 'm.fecha', 'm.tipo', 'm.monto', 'm.concepto', 'm.referencia', 'cb.nombre as caja']);

        $this->aplicarFechas($consulta, 'm.fecha', $desde, $hasta);

        $filas = [];
        $ingresos = 0.0;
        $egresos = 0.0;
        $porCaja = [];

        foreach ($consulta->get() as $fila) {
            $monto = (float) $fila->monto;
            $tipo = strtoupper((string) $fila->tipo);
            if ($tipo === 'INGRESO') {
                $ingresos += $monto;
            } else {
                $egresos += $monto;
            }

            $nombreCaja = (string) $fila->caja;
            $porCaja[$nombreCaja] ??= ['caja' => $nombreCaja, 'ingresos' => 0.0, 'egresos' => 0.0];
            $porCaja[$nombreCaja][$tipo === 'INGRESO' ? 'ingresos' : 'egresos'] += $monto;

            $filas[] = [
                'id' => (int) $fila->id,
                'fecha' => (string) $fila->fecha,
                'caja' => $nombreCaja,
                'tipo' => $tipo,
                'monto' => round($monto, 2),
                'concepto' => $fila->concepto,
                'referencia' => $fila->referencia,
            ];
        }

        return [
            'resumen' => [
                'movimientos' => count($filas),
                'ingresos_bob' => round($ingresos, 2),
                'egresos_bob' => round($egresos, 2),
                'saldo_bob' => round($ingresos - $egresos, 2),
            ],
            'por_caja' => array_values(array_map(static fn (array $f) => [
                'caja' => $f['caja'],
                'ingresos' => round($f['ingresos'], 2),
                'egresos' => round($f['egresos'], 2),
                'saldo' => round($f['ingresos'] - $f['egresos'], 2),
            ], $porCaja)),
            'filas' => $filas,
        ];
    }

    /* ===================================================================== */
    /* Contabilidad (estados financieros desde las vistas)                   */
    /* ===================================================================== */
    private function contabilidad(string $s, array $empresaIds): array
    {
        $comprobacion = DB::table("{$s}.vw_balance_comprobacion")
            ->whereIn('empresa_id', $empresaIds)
            ->orderBy('cuenta_codigo')
            ->get(['cuenta_codigo', 'cuenta_nombre', 'naturaleza', 'total_debe', 'total_haber', 'saldo_deudor', 'saldo_acreedor'])
            ->all();

        $resultados = DB::table("{$s}.vw_estado_resultados")
            ->whereIn('empresa_id', $empresaIds)
            ->orderBy('cuenta_codigo')
            ->get(['cuenta_codigo', 'cuenta_nombre', 'tipo_cuenta', 'monto'])
            ->all();

        $general = DB::table("{$s}.vw_balance_general")
            ->whereIn('empresa_id', $empresaIds)
            ->orderBy('cuenta_codigo')
            ->get(['cuenta_codigo', 'cuenta_nombre', 'tipo_cuenta', 'saldo'])
            ->all();

        $ingresos = 0.0;
        $gastos = 0.0;
        foreach ($resultados as $r) {
            if ($r->tipo_cuenta === 'INGRESO') {
                $ingresos += (float) $r->monto;
            } else {
                $gastos += (float) $r->monto;
            }
        }

        $activo = 0.0;
        $pasivo = 0.0;
        $patrimonio = 0.0;
        foreach ($general as $g) {
            match (strtolower((string) $g->tipo_cuenta)) {
                'activo' => $activo += (float) $g->saldo,
                'pasivo' => $pasivo += (float) $g->saldo,
                'patrimonio' => $patrimonio += (float) $g->saldo,
                default => null,
            };
        }

        return [
            'resumen' => [
                'activo' => round($activo, 2),
                'pasivo' => round($pasivo, 2),
                'patrimonio' => round($patrimonio, 2),
                'ingresos' => round($ingresos, 2),
                'gastos' => round($gastos, 2),
                'resultado' => round($ingresos - $gastos, 2),
            ],
            'comprobacion' => array_map(static fn (object $f) => [
                'cuenta_codigo' => (string) $f->cuenta_codigo,
                'cuenta_nombre' => (string) $f->cuenta_nombre,
                'naturaleza' => (string) $f->naturaleza,
                'total_debe' => round((float) $f->total_debe, 2),
                'total_haber' => round((float) $f->total_haber, 2),
                'saldo_deudor' => round((float) $f->saldo_deudor, 2),
                'saldo_acreedor' => round((float) $f->saldo_acreedor, 2),
            ], $comprobacion),
            'resultados' => array_map(static fn (object $f) => [
                'cuenta_codigo' => (string) $f->cuenta_codigo,
                'cuenta_nombre' => (string) $f->cuenta_nombre,
                'tipo_cuenta' => (string) $f->tipo_cuenta,
                'monto' => round((float) $f->monto, 2),
            ], $resultados),
            'general' => array_map(static fn (object $f) => [
                'cuenta_codigo' => (string) $f->cuenta_codigo,
                'cuenta_nombre' => (string) $f->cuenta_nombre,
                'tipo_cuenta' => (string) $f->tipo_cuenta,
                'saldo' => round((float) $f->saldo, 2),
            ], $general),
        ];
    }

    /* ===================================================================== */
    /* Utilidades                                                            */
    /* ===================================================================== */

    /** @return array<int, int> */
    private function empresaIds(object $usuario): array
    {
        $s = Schema::activo();

        return DB::table("{$s}.usuario_empresa")
            ->where('usuario_id', $usuario->id)
            ->where('activo', true)
            ->pluck('empresa_id')
            ->map(static fn ($id) => (int) $id)
            ->all();
    }

    /** @return string[] */
    private function seccionesSolicitadas(mixed $valor): array
    {
        if (is_string($valor)) {
            $valor = explode(',', $valor);
        }
        if (! is_array($valor) || $valor === []) {
            return self::SECCIONES;
        }

        $pedidas = array_values(array_filter(
            array_map(static fn ($v) => trim((string) $v), $valor),
            static fn (string $v) => in_array($v, self::SECCIONES, true),
        ));

        return $pedidas === [] ? self::SECCIONES : $pedidas;
    }

    private function fecha(mixed $valor): ?string
    {
        if (! is_string($valor) || trim($valor) === '') {
            return null;
        }

        $fecha = \DateTimeImmutable::createFromFormat('Y-m-d', substr(trim($valor), 0, 10));

        return $fecha instanceof \DateTimeImmutable ? $fecha->format('Y-m-d') : null;
    }

    private function aplicarFechas($consulta, string $columna, ?string $desde, ?string $hasta): void
    {
        if ($desde !== null) {
            $consulta->whereDate($columna, '>=', $desde);
        }
        if ($hasta !== null) {
            $consulta->whereDate($columna, '<=', $hasta);
        }
    }
}
