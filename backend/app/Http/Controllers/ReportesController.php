<?php

namespace App\Http\Controllers;

use App\Support\Schema;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

/**
 * Módulo `reportes` — reportes de PLATAFORMA (SUPER ADMIN, lado BAP).
 *
 * El ADMINISTRADOR administra empresas cliente y suscripciones: los reportes
 * resumen la base de clientes de VisualGas y los ingresos por suscripciones
 * (pagos aprobados), no la contabilidad operativa de cada empresa.
 */
class ReportesController extends Controller
{
    public function listar(): JsonResponse
    {
        return response()->json($this->consultar());
    }

    /* GET /api/reportes/pdf — el reporte de plataforma completo en PDF. */
    public function pdf(): mixed
    {
        $datos = $this->consultar();

        $pdf = Pdf::loadView('pdf.reportes', [
            'resumen' => $datos['resumen'],
            'empresas' => $datos['empresas'],
            'ingresos' => $datos['ingresos_mensuales'],
            'porPlan' => $datos['por_plan'],
            'ultimosPagos' => $datos['ultimos_pagos'],
            'generado' => now()->format('d/m/Y H:i'),
        ])->setPaper('a4', 'portrait');

        return $pdf->download('reportes_visualgas.pdf');
    }

    /* Datos compartidos entre la API JSON y el PDF. */
    private function consultar(): array
    {
        $s = Schema::activo();

        /* Empresas y su estado de suscripción vigente. */
        $empresas = DB::table("{$s}.empresas as e")
            ->leftJoin("{$s}.suscripciones as sus", function ($union) {
                $union->on('sus.empresa_id', '=', 'e.id')
                    ->whereIn('sus.estado', ['pendiente_pago', 'activa', 'en_prorroga']);
            })
            ->leftJoin("{$s}.planes as p", 'p.plan_id', '=', 'sus.plan_id')
            ->orderBy('e.id')
            ->get([
                'e.id', 'e.razon_social', 'e.nit',
                'sus.suscripcion_id', 'sus.estado AS suscripcion_estado',
                'sus.fecha_vencimiento AS suscripcion_vence',
                'p.nombre AS plan_nombre', 'p.precio AS plan_precio', 'p.moneda AS plan_moneda',
            ])->all();

        /* Ingresos: pagos aprobados, agrupados por mes. */
        $ingresosMensuales = DB::table("{$s}.pagos as pg")
            ->where('pg.estado', 'aprobado')
            ->selectRaw("TO_CHAR(pg.fecha_pago, 'YYYY-MM') AS mes, SUM(pg.monto) AS total")
            ->groupBy(DB::raw("TO_CHAR(pg.fecha_pago, 'YYYY-MM')"))
            ->orderBy('mes')
            ->get()->all();

        /* Distribución por plan (suscripciones activas). */
        $porPlan = DB::table("{$s}.suscripciones as sus")
            ->join("{$s}.planes as p", 'p.plan_id', '=', 'sus.plan_id')
            ->whereIn('sus.estado', ['pendiente_pago', 'activa', 'en_prorroga'])
            ->groupBy('p.plan_id', 'p.nombre', 'p.precio', 'p.moneda', 'p.duracion_meses')
            ->orderBy('p.precio')
            ->get([
                'p.plan_id', 'p.nombre AS plan_nombre', 'p.precio', 'p.moneda', 'p.duracion_meses',
                DB::raw('COUNT(*) AS suscripciones'),
            ])->all();

        /* Últimos pagos registrados. */
        $ultimosPagos = DB::table("{$s}.pagos as pg")
            ->join("{$s}.suscripciones as sus", 'sus.suscripcion_id', '=', 'pg.suscripcion_id')
            ->join("{$s}.empresas as e", 'e.id', '=', 'sus.empresa_id')
            ->join("{$s}.planes as p", 'p.plan_id', '=', 'sus.plan_id')
            ->orderByDesc('pg.created_at')
            ->limit(15)
            ->get([
                'pg.pago_id', 'e.razon_social', 'p.nombre AS plan_nombre',
                'pg.monto', 'pg.moneda', 'pg.estado', 'pg.fecha_pago',
                'pg.created_at AS creado_en',
            ])->all();

        /* Altas de empresas por mes (para el gráfico de crecimiento). */
        $altasMensuales = DB::table("{$s}.empresas")
            ->selectRaw("TO_CHAR(creado_en, 'YYYY-MM') AS mes, COUNT(*) AS total")
            ->groupBy(DB::raw("TO_CHAR(creado_en, 'YYYY-MM')"))
            ->orderBy('mes')
            ->get()->all();

        /* Distribución de pagos por estado. */
        $pagosPorEstado = DB::table("{$s}.pagos")
            ->selectRaw('estado, COUNT(*) AS total, COALESCE(SUM(monto), 0) AS monto')
            ->groupBy('estado')
            ->orderByDesc('total')
            ->get()->all();

        /* Distribución de pagos por método. */
        $pagosPorMetodo = DB::table("{$s}.pagos")
            ->selectRaw("COALESCE(metodo_pago, 'sin_especificar') AS metodo, COUNT(*) AS total")
            ->groupBy('metodo_pago')
            ->orderByDesc('total')
            ->get()->all();

        /* Empresas que más han pagado (solo pagos aprobados). */
        $topEmpresas = DB::table("{$s}.pagos as pg")
            ->join("{$s}.suscripciones as sus", 'sus.suscripcion_id', '=', 'pg.suscripcion_id')
            ->join("{$s}.empresas as e", 'e.id', '=', 'sus.empresa_id')
            ->where('pg.estado', 'aprobado')
            ->groupBy('e.id', 'e.razon_social')
            ->selectRaw('e.razon_social, COUNT(*) AS pagos, SUM(pg.monto) AS total')
            ->orderByDesc('total')
            ->limit(6)
            ->get()->all();

        $activas = 0;
        $pendientes = 0;
        $enProrroga = 0;
        foreach ($empresas as $empresa) {
            match ((string) ($empresa->suscripcion_estado ?? '')) {
                'activa' => $activas++,
                'pendiente_pago' => $pendientes++,
                'en_prorroga' => $enProrroga++,
                default => null,
            };
        }

        $ingresoTotal = 0.0;
        $ingresoMesActual = 0.0;
        $ingresoMesAnterior = 0.0;
        $mesActual = now()->format('Y-m');
        $mesAnterior = now()->subMonthNoOverflow()->format('Y-m');
        foreach ($ingresosMensuales as $fila) {
            $ingresoTotal += (float) $fila->total;
            if ((string) $fila->mes === $mesActual) {
                $ingresoMesActual = (float) $fila->total;
            }
            if ((string) $fila->mes === $mesAnterior) {
                $ingresoMesAnterior = (float) $fila->total;
            }
        }

        $pagosTotales = (int) DB::table("{$s}.pagos")->count();
        $pagosAprobados = (int) DB::table("{$s}.pagos")->where('estado', 'aprobado')->count();
        $tasaAprobacion = $pagosTotales > 0 ? round($pagosAprobados / $pagosTotales * 100, 1) : 0.0;
        $ticketPromedio = $pagosAprobados > 0 ? round($ingresoTotal / $pagosAprobados, 2) : 0.0;
        $empresasNuevasMes = (int) DB::table("{$s}.empresas")
            ->whereRaw("TO_CHAR(creado_en, 'YYYY-MM') = ?", [$mesActual])
            ->count();
        $variacionMes = $ingresoMesAnterior > 0
            ? round((($ingresoMesActual - $ingresoMesAnterior) / $ingresoMesAnterior) * 100, 1)
            : ($ingresoMesActual > 0 ? 100.0 : 0.0);

        return [
            'resumen' => [
                'empresas' => count($empresas),
                'suscripciones_activas' => $activas,
                'suscripciones_pendientes' => $pendientes,
                'suscripciones_prorroga' => $enProrroga,
                'ingreso_total' => round($ingresoTotal, 2),
                'ingreso_mes_actual' => round($ingresoMesActual, 2),
                'ingreso_mes_anterior' => round($ingresoMesAnterior, 2),
                'variacion_mes' => $variacionMes,
                'ticket_promedio' => $ticketPromedio,
                'tasa_aprobacion' => $tasaAprobacion,
                'pagos_totales' => $pagosTotales,
                'pagos_aprobados' => $pagosAprobados,
                'empresas_nuevas_mes' => $empresasNuevasMes,
            ],
            'empresas' => array_map(static fn (object $e) => [
                'id' => (int) $e->id,
                'razon_social' => (string) $e->razon_social,
                'nit' => (string) $e->nit,
                'suscripcion_estado' => $e->suscripcion_estado,
                'plan' => $e->plan_nombre,
                'precio' => $e->plan_precio === null ? null : (float) $e->plan_precio,
                'moneda' => $e->plan_moneda,
                'vence' => $e->suscripcion_vence === null ? null : (string) $e->suscripcion_vence,
            ], $empresas),
            'ingresos_mensuales' => array_map(static fn (object $f) => [
                'mes' => (string) $f->mes,
                'total' => round((float) $f->total, 2),
            ], $ingresosMensuales),
            'por_plan' => array_map(static fn (object $f) => [
                'plan_id' => (int) $f->plan_id,
                'plan' => (string) $f->plan_nombre,
                'precio' => (float) $f->precio,
                'moneda' => (string) $f->moneda,
                'duracion_meses' => (int) $f->duracion_meses,
                'suscripciones' => (int) $f->suscripciones,
            ], $porPlan),
            'ultimos_pagos' => array_map(static fn (object $f) => [
                'pago_id' => (int) $f->pago_id,
                'empresa' => (string) $f->razon_social,
                'plan' => (string) $f->plan_nombre,
                'monto' => (float) $f->monto,
                'moneda' => (string) $f->moneda,
                'estado' => (string) $f->estado,
                'fecha_pago' => $f->fecha_pago === null ? null : (string) $f->fecha_pago,
                'creado_en' => (string) $f->creado_en,
            ], $ultimosPagos),
            'altas_mensuales' => array_map(static fn (object $f) => [
                'mes' => (string) $f->mes,
                'total' => (int) $f->total,
            ], $altasMensuales),
            'pagos_por_estado' => array_map(static fn (object $f) => [
                'estado' => (string) $f->estado,
                'total' => (int) $f->total,
                'monto' => round((float) $f->monto, 2),
            ], $pagosPorEstado),
            'pagos_por_metodo' => array_map(static fn (object $f) => [
                'metodo' => (string) $f->metodo,
                'total' => (int) $f->total,
            ], $pagosPorMetodo),
            'top_empresas' => array_map(static fn (object $f) => [
                'empresa' => (string) $f->razon_social,
                'pagos' => (int) $f->pagos,
                'total' => round((float) $f->total, 2),
            ], $topEmpresas),
        ];
    }
}
