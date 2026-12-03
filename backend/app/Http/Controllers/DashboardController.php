<?php

namespace App\Http\Controllers;

use App\Support\Schema;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Dashboard del inicio â€” indicadores REALES segÃºn el rol del usuario.
 *
 *   ADMINISTRADOR â†’ salud de la plataforma (empresas, suscripciones, ingresos).
 *   CONTADOR      â†’ contabilidad de la empresa (resultados, comprobantes).
 *   OPERADOR      â†’ cartera de cobros y clientes.
 *
 * Todo se calcula desde la BD en el alcance de empresas del usuario.
 */
class DashboardController extends Controller
{
    public function resumen(Request $request): JsonResponse
    {
        $usuario = $request->attributes->get('visualgas_usuario');

        $roles = DB::table(Schema::t('usuario_roles').' as ur')
            ->join(Schema::t('roles').' as r', 'r.id', '=', 'ur.rol_id')
            ->where('ur.usuario_id', $usuario->id)
            ->orderBy('r.id')
            ->pluck('r.codigo')
            ->all();

        if (in_array('ADMINISTRADOR', $roles, true)) {
            return $this->admin();
        }
        if (in_array('CONTADOR', $roles, true)) {
            return $this->contador($usuario->id);
        }

        return $this->operador(in_array('AUXILIAR', $roles, true) ? 'AUXILIAR' : 'OPERADOR');
    }

    /* ===================================================================== */
    /* GANANCIAS DEL DÃA (mÃ³dulo ganancias_del_dia) â€” ingresos REALES de la   */
    /* plataforma: pagos de suscripciÃ³n aprobados + precios de referencia.    */
    /* ===================================================================== */
    public function gananciasDia(): JsonResponse
    {
        $s = Schema::activo();
        $mesActual = now()->format('Y-m');

        $aprobados = DB::table("{$s}.pagos")->where('estado', 'aprobado');

        $ingresoHoy = (float) (clone $aprobados)->whereDate('fecha_pago', today())->sum('monto');
        $ingresoAyer = (float) (clone $aprobados)->whereDate('fecha_pago', today()->subDay())->sum('monto');
        $ingresoMes = (float) (clone $aprobados)
            ->whereRaw("TO_CHAR(fecha_pago, 'YYYY-MM') = ?", [$mesActual])
            ->sum('monto');
        $ingresoTotal = (float) (clone $aprobados)->sum('monto');

        $pagosHoy = DB::table("{$s}.pagos")
            ->whereDate('created_at', today())
            ->selectRaw("COUNT(*) FILTER (WHERE estado = 'aprobado') AS aprobados, "
                . "COUNT(*) FILTER (WHERE estado = 'pendiente') AS pendientes, "
                . "COUNT(*) FILTER (WHERE estado = 'rechazado') AS rechazados")
            ->first();

        /* Totales del mes actual (para la vista "Ganancias del mes"). */
        $pagosMes = DB::table("{$s}.pagos")
            ->whereRaw("TO_CHAR(created_at, 'YYYY-MM') = ?", [$mesActual])
            ->selectRaw("COUNT(*) AS total, "
                . "COUNT(*) FILTER (WHERE estado = 'aprobado') AS aprobados, "
                . "COUNT(*) FILTER (WHERE estado = 'pendiente') AS pendientes, "
                . "COUNT(*) FILTER (WHERE estado = 'rechazado') AS rechazados")
            ->first();

        $mesAnterior = now()->subMonthNoOverflow()->format('Y-m');
        $ingresoMesAnterior = (float) (clone $aprobados)
            ->whereRaw("TO_CHAR(fecha_pago, 'YYYY-MM') = ?", [$mesAnterior])
            ->sum('monto');

        $pagosMesAprobados = (int) ($pagosMes->aprobados ?? 0);
        $ticketPromedioMes = $pagosMesAprobados > 0 ? round($ingresoMes / $pagosMesAprobados, 2) : 0.0;

        /* Serie de los Ãºltimos 6 meses de pagos aprobados (por fecha de pago). */
        $etiquetas = ['01' => 'Ene', '02' => 'Feb', '03' => 'Mar', '04' => 'Abr', '05' => 'May',
            '06' => 'Jun', '07' => 'Jul', '08' => 'Ago', '09' => 'Sep', '10' => 'Oct',
            '11' => 'Nov', '12' => 'Dic'];

        $serie = DB::table("{$s}.pagos as pg")
            ->where('pg.estado', 'aprobado')
            ->where('pg.fecha_pago', '>=', now()->subMonthsNoOverflow(5)->startOfMonth())
            ->groupBy(DB::raw("TO_CHAR(pg.fecha_pago, 'YYYY-MM')"))
            ->orderByRaw('1')
            ->get([DB::raw("TO_CHAR(pg.fecha_pago, 'YYYY-MM') AS mes"), DB::raw('SUM(pg.monto) AS total')])
            ->map(static function (object $f) use ($etiquetas): array {
                $mes = (string) $f->mes;

                return [
                    'mes' => $mes,
                    'etiqueta' => $etiquetas[substr($mes, 5, 2)] ?? $mes,
                    'valor' => round((float) $f->total, 2),
                ];
            })->all();

        /* Movimientos: los del mes; si no hubo, los Ãºltimos registrados. */
        $campos = [
            'pg.pago_id', 'pg.monto', 'pg.moneda', 'pg.estado',
            DB::raw("TO_CHAR(pg.created_at, 'YYYY-MM-DD') AS fecha"),
            DB::raw("TO_CHAR(pg.created_at, 'HH24:MI') AS hora"),
            DB::raw("'SuscripciÃ³n VisualGas Â· ' || p.nombre AS concepto"),
            'e.razon_social AS origen',
        ];

        $consulta = static function () use ($s, $campos) {
            return DB::table("{$s}.pagos as pg")
                ->join("{$s}.suscripciones as sus", 'sus.suscripcion_id', '=', 'pg.suscripcion_id')
                ->join("{$s}.empresas as e", 'e.id', '=', 'sus.empresa_id')
                ->join("{$s}.planes as p", 'p.plan_id', '=', 'sus.plan_id')
                ->select($campos);
        };

        $movimientos = $consulta()
            ->whereRaw("TO_CHAR(pg.created_at, 'YYYY-MM') = ?", [$mesActual])
            ->orderByDesc('pg.created_at')
            ->get();
        $movimientosDelMes = $movimientos->isNotEmpty();
        if (! $movimientosDelMes) {
            $movimientos = $consulta()->orderByDesc('pg.created_at')->limit(8)->get();
        }

        $precios = DB::table("{$s}.planes")
            ->whereIn('codigo', ['MENSUAL', 'ANUAL'])
            ->pluck('precio', 'codigo');

        return response()->json([
            'fecha' => today()->toDateString(),
            'mes' => $mesActual,
            'kpi' => [
                'ingresos_hoy' => round($ingresoHoy, 2),
                'ingresos_ayer' => round($ingresoAyer, 2),
                'ingresos_mes' => round($ingresoMes, 2),
                'ingresos_mes_anterior' => round($ingresoMesAnterior, 2),
                'ingreso_total' => round($ingresoTotal, 2),
                'pagos_hoy_aprobados' => (int) ($pagosHoy->aprobados ?? 0),
                'pagos_hoy_pendientes' => (int) ($pagosHoy->pendientes ?? 0),
                'pagos_hoy_rechazados' => (int) ($pagosHoy->rechazados ?? 0),
                'pagos_mes_totales' => (int) ($pagosMes->total ?? 0),
                'pagos_mes_aprobados' => $pagosMesAprobados,
                'pagos_mes_pendientes' => (int) ($pagosMes->pendientes ?? 0),
                'pagos_mes_rechazados' => (int) ($pagosMes->rechazados ?? 0),
                'ticket_promedio_mes' => $ticketPromedioMes,
                'pagos_pendientes' => (int) DB::table("{$s}.pagos")->where('estado', 'pendiente')->count(),
            ],
            'serie' => $serie,
            'movimientos_del_mes' => $movimientosDelMes,
            'movimientos' => $movimientos->map(static fn (object $f): array => [
                'hora' => (string) $f->hora,
                'fecha' => (string) $f->fecha,
                'concepto' => (string) $f->concepto,
                'origen' => (string) $f->origen,
                'estado' => (string) $f->estado,
                'monto' => (float) $f->monto,
                'moneda' => (string) $f->moneda,
            ])->all(),
            'precios' => [
                'mensual' => (float) ($precios['MENSUAL'] ?? 0),
                'anual' => (float) ($precios['ANUAL'] ?? 0),
            ],
        ]);
    }

    /* ===================================================================== */
    /* ADMINISTRADOR: salud de la plataforma                                  */
    /* ===================================================================== */
    private function admin(): JsonResponse
    {
        $s = Schema::activo();

        $suscripciones = DB::table("{$s}.suscripciones as sus")
            ->join("{$s}.empresas as e", 'e.id', '=', 'sus.empresa_id')
            ->whereIn('sus.estado', ['pendiente_pago', 'activa', 'en_prorroga'])
            ->groupBy('sus.estado')
            ->get([DB::raw('sus.estado'), DB::raw('COUNT(*) AS total')])
            ->pluck('total', 'estado')
            ->all();

        $ingresosMensuales = DB::table("{$s}.pagos as pg")
            ->where('pg.estado', 'aprobado')
            ->selectRaw("TO_CHAR(pg.fecha_pago, 'YYYY-MM') AS mes, SUM(pg.monto) AS total")
            ->groupBy(DB::raw("TO_CHAR(pg.fecha_pago, 'YYYY-MM')"))
            ->orderBy('mes')
            ->get()->all();

        $ingresoTotal = 0.0;
        $ingresoMesActual = 0.0;
        $mesActual = now()->format('Y-m');
        foreach ($ingresosMensuales as $fila) {
            $ingresoTotal += (float) $fila->total;
            if ((string) $fila->mes === $mesActual) {
                $ingresoMesActual = (float) $fila->total;
            }
        }

        $usuarios = DB::table("{$s}.usuarios")
            ->selectRaw('COUNT(*) AS total, COUNT(*) FILTER (WHERE activo) AS activos')
            ->first();

        $pagosPendientes = DB::table("{$s}.pagos")
            ->where('estado', 'pendiente')
            ->count();

        $actividad = DB::table("{$s}.pagos as pg")
            ->join("{$s}.suscripciones as sus", 'sus.suscripcion_id', '=', 'pg.suscripcion_id')
            ->join("{$s}.empresas as e", 'e.id', '=', 'sus.empresa_id')
            ->orderByDesc('pg.created_at')
            ->limit(8)
            ->get([
                'pg.pago_id', 'e.razon_social', 'pg.monto', 'pg.moneda',
                'pg.estado', 'pg.created_at AS creado_en',
            ])->all();

        return response()->json([
            'rol' => 'ADMINISTRADOR',
            'kpi' => [
                'empresas' => (int) DB::table("{$s}.empresas")->count(),
                'empresas_activas' => (int) ($suscripciones['activa'] ?? 0),
                'suscripciones_pendientes' => (int) ($suscripciones['pendiente_pago'] ?? 0),
                'ingreso_total' => round($ingresoTotal, 2),
                'ingreso_mes_actual' => round($ingresoMesActual, 2),
                'usuarios_total' => (int) $usuarios->total,
                'usuarios_activos' => (int) $usuarios->activos,
                'pagos_pendientes' => $pagosPendientes,
            ],
            'serie' => array_map(static fn (object $f) => [
                'mes' => (string) $f->mes,
                'valor' => round((float) $f->total, 2),
            ], $ingresosMensuales),
            'actividad' => array_map(static fn (object $f) => [
                'tipo' => 'transaccion',
                'titulo' => 'Pago ' . (string) $f->estado,
                'detalle' => (string) $f->razon_social . ' Â· Bs ' . number_format((float) $f->monto, 2),
                'fecha' => (string) $f->creado_en,
            ], $actividad),
        ]);
    }

    /* ===================================================================== */
    /* CONTADOR: contabilidad de la empresa                                   */
    /* ===================================================================== */
    private function contador(int $usuarioId): JsonResponse
    {
        $s = Schema::activo();

        $ids = DB::table("{$s}.usuario_empresa")
            ->where('usuario_id', $usuarioId)
            ->where('activo', true)
            ->pluck('empresa_id');

        $resultados = DB::table("{$s}.vw_estado_resultados")
            ->whereIn('empresa_id', $ids)
            ->get(['tipo_cuenta', 'monto']);

        $ingresos = 0.0;
        $gastos = 0.0;
        foreach ($resultados as $r) {
            if ($r->tipo_cuenta === 'INGRESO') {
                $ingresos += (float) $r->monto;
            } else {
                $gastos += (float) $r->monto;
            }
        }

        $general = DB::table("{$s}.vw_balance_general")
            ->whereIn('empresa_id', $ids)
            ->groupBy('tipo_cuenta')
            ->selectRaw('tipo_cuenta, SUM(saldo) AS saldo')
            ->pluck('saldo', 'tipo_cuenta');

        $comprobantes = DB::table("{$s}.comprobantes")
            ->whereIn('empresa_id', $ids)
            ->selectRaw("estado, COUNT(*) AS total")
            ->groupBy('estado')
            ->pluck('total', 'estado')
            ->all();

        $periodoAbierto = DB::table("{$s}.periodos_contables")
            ->whereIn('empresa_id', $ids)
            ->where('estado', 'ABIERTO')
            ->orderBy('fecha_inicio')
            ->first();

        $serie = DB::table("{$s}.vw_grafico_ingresos_gastos")
            ->whereIn('empresa_id', $ids)
            ->orderBy('mes')
            ->get();

        $actividad = DB::table("{$s}.vw_libro_diario")
            ->whereIn('empresa_id', $ids)
            ->orderByDesc('fecha_comprobante')
            ->orderByDesc('numero_linea')
            ->limit(8)
            ->get();

        return response()->json([
            'rol' => 'CONTADOR',
            'kpi' => [
                'ingresos' => round($ingresos, 2),
                'gastos' => round($gastos, 2),
                'resultado' => round($ingresos - $gastos, 2),
                'activo' => round((float) ($general['ACTIVO'] ?? 0), 2),
                'comprobantes_total' => (int) array_sum($comprobantes),
                'comprobantes_borrador' => (int) ($comprobantes['BORRADOR'] ?? 0),
                'comprobantes_contabilizados' => (int) ($comprobantes['CONTABILIZADO'] ?? 0),
                'comprobantes_anulados' => (int) ($comprobantes['ANULADO'] ?? 0),
                'periodo_abierto' => $periodoAbierto === null ? null : (string) $periodoAbierto->nombre,
            ],
            'serie' => $serie->map(static fn (object $f) => [
                'mes' => (string) $f->mes,
                'valor' => round((float) $f->ingresos - (float) $f->gastos, 2),
            ])->all(),
            'actividad' => $actividad->map(static fn (object $f) => [
                'tipo' => 'transaccion',
                'titulo' => (string) $f->numero_comprobante,
                'detalle' => (string) $f->cuenta_codigo . ' Â· ' . (string) $f->cuenta_nombre
                    . ' â€” Debe Bs ' . number_format((float) $f->debe, 2)
                    . ' / Haber Bs ' . number_format((float) $f->haber, 2),
                'fecha' => (string) $f->fecha_comprobante,
            ])->all(),
        ]);
    }

    /* ===================================================================== */
    /* OPERADOR: cartera de cobros y clientes                                 */
    /* ===================================================================== */
    private function operador(string $rol = 'OPERADOR'): JsonResponse
    {
        $s = Schema::activo();

        $documentos = DB::table("{$s}.documento_venta")
            ->orderByDesc('id')
            ->limit(200)
            ->get(['id', 'numero_documento', 'monto_bob', 'monto_usd', 'moneda_documento', 'fecha_vencimiento']);

        $ids = $documentos->pluck('id')->all();

        $movimientos = $ids === []
            ? collect()
            : DB::table("{$s}.transacciones")
                ->whereIn('id_documento_venta', $ids)
                ->get(['id_documento_venta', 'tipo_movimiento', 'monto_bob', 'monto_usd']);

        $porDocumento = $movimientos->groupBy('id_documento_venta');
        $hoy = now()->startOfDay();

        $carteraBob = 0.0;
        $carteraUsd = 0.0;
        $cobradoBob = 0.0;
        $cobradoUsd = 0.0;
        $vencidos = 0;
        $saldoVencidoBob = 0.0;
        $saldados = 0;

        foreach ($documentos as $d) {
            $esUsd = (int) $d->moneda_documento === 2;
            $colMonto = $esUsd ? 'monto_usd' : 'monto_bob';
            $saldo = $esUsd ? (float) ($d->monto_usd ?? 0) : (float) ($d->monto_bob ?? 0);
            $tipoAjuste = $esUsd ? 3 : 4;

            foreach ($porDocumento[(int) $d->id] ?? collect() as $mov) {
                $valor = (float) ($mov->{$colMonto} ?? 0);
                $tipo = (int) $mov->tipo_movimiento;
                if ($tipo === 1) {
                    $saldo += $valor;
                } elseif ($tipo === 2) {
                    $saldo -= $valor;
                    if ($esUsd) {
                        $cobradoUsd += $valor;
                    } else {
                        $cobradoBob += $valor;
                    }
                } elseif ($tipo === $tipoAjuste) {
                    $saldo += $valor;
                }
            }

            if ($saldo <= 0.005) {
                $saldados++;
            }
            if ($d->fecha_vencimiento !== null && $saldo > 0.005 && new \DateTimeImmutable((string) $d->fecha_vencimiento) < $hoy) {
                $vencidos++;
                if (!$esUsd) {
                    $saldoVencidoBob += $saldo;
                }
            }
            $carteraBob += (float) ($d->monto_bob ?? 0);
            $carteraUsd += (float) ($d->monto_usd ?? 0);
        }

        $actividad = DB::table("{$s}.documento_venta as dv")
            ->join("{$s}.cliente as c", 'c.id', '=', 'dv.cliente_id')
            ->orderByDesc('dv.id')
            ->limit(8)
            ->get(['dv.id', 'dv.numero_documento', 'c.razon_social', 'dv.fecha_movimiento', 'dv.monto_bob']);

        return response()->json([
            'rol' => $rol,
            'kpi' => [
                'clientes' => (int) DB::table("{$s}.cliente")->count(),
                'documentos' => $documentos->count(),
                'cartera_bob' => round($carteraBob, 2),
                'cobrado_bob' => round($cobradoBob, 2),
                'documentos_saldados' => $saldados,
                'vencidos' => $vencidos,
                'saldo_vencido_bob' => round($saldoVencidoBob, 2),
                'cartera_usd' => round($carteraUsd, 2),
            ],
            'serie' => [],
            'actividad' => $actividad->map(static fn (object $f) => [
                'tipo' => 'cliente',
                'titulo' => (string) $f->numero_documento,
                'detalle' => (string) $f->razon_social . ' Â· Bs ' . number_format((float) $f->monto_bob, 2),
                'fecha' => (string) $f->fecha_movimiento,
            ])->all(),
        ]);
    }
}
