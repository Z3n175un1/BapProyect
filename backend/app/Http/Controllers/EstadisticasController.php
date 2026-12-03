<?php

namespace App\Http\Controllers;

use App\Support\Alcance;
use App\Support\Schema;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Módulo `estadisticas` — indicadores reales del sistema.
 *
 * No crea datos: agrega usuarios, empresas, suscripciones, pagos, eventos,
 * cartera y comprobantes. El alcance se limita a las empresas del usuario
 * autenticado (A07).
 */
class EstadisticasController extends Controller
{
    public function resumen(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $usuario = $request->attributes->get('visualgas_usuario');
        $empresas = Alcance::empresas($usuario);
        $usuarios = Alcance::usuariosDeEmpresas($empresas);

        if ($empresas === []) {
            return response()->json([
                'generado_en' => now()->toIso8601String(),
                'kpi' => $this->kpisVacios(),
                'actividad' => [],
                'eventos_por_tipo' => [],
                'usuarios_por_rol' => [],
                'modulos_asignados' => [],
                'pagos_por_estado' => [],
                'pagos_por_metodo' => [],
                'ingresos_mensuales' => [],
                'comprobantes_por_estado' => [],
                'cartera' => $this->carteraVacia(),
            ]);
        }

        $empresasTotal = DB::table("{$s}.empresas")->count();
        $empresasActivas = DB::table("{$s}.empresas")->where('activo', true)->count();

        $usuariosTotal = count($usuarios);
        $usuariosActivos = $usuarios === []
            ? 0
            : DB::table("{$s}.usuarios")->whereIn('id', $usuarios)->where('activo', true)->count();

        $suscripciones = DB::table("{$s}.suscripciones")
            ->whereIn('empresa_id', $empresas)
            ->selectRaw('estado, count(*) AS total')
            ->groupBy('estado')
            ->pluck('total', 'estado');

        $pagos = DB::table("{$s}.pagos as p")
            ->join("{$s}.suscripciones as sus", 'sus.suscripcion_id', '=', 'p.suscripcion_id')
            ->whereIn('sus.empresa_id', $empresas)
            ->selectRaw('p.estado, count(*) AS total, COALESCE(SUM(p.monto), 0) AS monto')
            ->groupBy('p.estado')
            ->get();

        $pagosPorEstado = [];
        $montoAprobado = 0.0;
        foreach ($pagos as $pago) {
            $pagosPorEstado[(string) $pago->estado] = [
                'total' => (int) $pago->total,
                'monto' => round((float) $pago->monto, 2),
            ];
            if ((string) $pago->estado === 'aprobado') {
                $montoAprobado += (float) $pago->monto;
            }
        }

        $clientes = DB::table("{$s}.cliente")->count();
        $documentos = DB::table("{$s}.documento_venta")->count();

        $comprobantes = DB::table("{$s}.comprobantes")
            ->whereIn('empresa_id', $empresas)
            ->selectRaw('estado, count(*) AS total')
            ->groupBy('estado')
            ->pluck('total', 'estado');

        $documentosRows = DB::table("{$s}.documento_venta")->get([
            'id', 'monto_bob', 'monto_usd', 'moneda_documento',
        ]);
        $cobros = DB::table("{$s}.transacciones")
            ->where('tipo_movimiento', 2)
            ->get(['id_documento_venta', 'monto_bob', 'monto_usd']);

        $cartera = $this->cartera($documentosRows->all(), $cobros->all());

        /* Ingresos aprobados por mes (alcance del usuario). */
        $ingresosMensuales = DB::table("{$s}.pagos as p")
            ->join("{$s}.suscripciones as sus", 'sus.suscripcion_id', '=', 'p.suscripcion_id')
            ->whereIn('sus.empresa_id', $empresas)
            ->where('p.estado', 'aprobado')
            ->selectRaw("TO_CHAR(COALESCE(p.fecha_pago, p.created_at), 'YYYY-MM') AS mes, SUM(p.monto) AS total")
            ->groupBy(DB::raw("TO_CHAR(COALESCE(p.fecha_pago, p.created_at), 'YYYY-MM')"))
            ->orderBy('mes')
            ->get();

        /* Pagos por método (alcance del usuario). */
        $pagosPorMetodo = DB::table("{$s}.pagos as p")
            ->join("{$s}.suscripciones as sus", 'sus.suscripcion_id', '=', 'p.suscripcion_id')
            ->whereIn('sus.empresa_id', $empresas)
            ->selectRaw("COALESCE(p.metodo_pago, 'sin_especificar') AS metodo, count(*) AS total")
            ->groupBy('p.metodo_pago')
            ->orderByDesc('total')
            ->get();

        $pagosTotales = 0;
        foreach ($pagosPorEstado as $detalle) {
            $pagosTotales += $detalle['total'];
        }
        $pagosAprobados = (int) ($pagosPorEstado['aprobado']['total'] ?? 0);
        $ticketPromedio = $pagosAprobados > 0 ? round($montoAprobado / $pagosAprobados, 2) : 0.0;
        $tasaCobro = $cartera['documentos'] > 0
            ? round($cartera['saldados'] / $cartera['documentos'] * 100, 1)
            : 0.0;

        return response()->json([
            'generado_en' => now()->toIso8601String(),
            'kpi' => [
                'empresas' => $empresasTotal,
                'empresas_activas' => $empresasActivas,
                'usuarios' => $usuariosTotal,
                'usuarios_activos' => $usuariosActivos,
                'suscripciones_activas' => (int) ($suscripciones['activa'] ?? 0),
                'suscripciones_pendientes' => (int) ($suscripciones['pendiente_pago'] ?? 0),
                'clientes' => $clientes,
                'documentos' => $documentos,
                'comprobantes' => (int) $comprobantes->sum(),
                'comprobantes_contabilizados' => (int) ($comprobantes['CONTABILIZADO'] ?? 0),
                'pagos_aprobados' => $pagosAprobados,
                'pagos_totales' => $pagosTotales,
                'monto_aprobado' => round($montoAprobado, 2),
                'ticket_promedio' => $ticketPromedio,
                'tasa_cobro' => $tasaCobro,
            ],
            'pagos_por_estado' => $pagosPorEstado,
            'pagos_por_metodo' => $pagosPorMetodo->map(static fn ($f) => [
                'metodo' => (string) $f->metodo,
                'total' => (int) $f->total,
            ])->all(),
            'ingresos_mensuales' => $ingresosMensuales->map(static fn ($f) => [
                'mes' => (string) $f->mes,
                'total' => round((float) $f->total, 2),
            ])->all(),
            'comprobantes_por_estado' => $comprobantes,
            'actividad' => $this->actividad($s, $usuarios),
            'eventos_por_tipo' => DB::table("{$s}.eventos_seguridad")
                ->whereIn('usuario_id', $usuarios ?: [0])
                ->selectRaw('tipo_evento, severidad, count(*) AS total')
                ->groupBy('tipo_evento', 'severidad')
                ->orderByDesc('total')
                ->limit(10)
                ->get()
                ->map(static fn ($f) => [
                    'tipo' => (string) $f->tipo_evento,
                    'severidad' => (string) $f->severidad,
                    'total' => (int) $f->total,
                ])
                ->all(),
            'usuarios_por_rol' => $this->usuariosPorRol($s, $usuarios),
            'modulos_asignados' => DB::table("{$s}.rol_modulos as rm")
                ->join("{$s}.modulos as m", 'm.id', '=', 'rm.modulo_id')
                ->selectRaw('m.codigo, m.nombre, count(*) AS total')
                ->groupBy('m.codigo', 'm.nombre')
                ->orderByDesc('total')
                ->limit(12)
                ->get()
                ->map(static fn ($f) => [
                    'codigo' => (string) $f->codigo,
                    'nombre' => (string) $f->nombre,
                    'total' => (int) $f->total,
                ])
                ->all(),
            'cartera' => $cartera,
        ]);
    }

    private function actividad(string $s, array $usuarios): array
    {
        if ($usuarios === []) {
            return [];
        }

        $filas = DB::table("{$s}.eventos_seguridad")
            ->whereIn('usuario_id', $usuarios)
            ->where('creado_en', '>=', now()->subDays(13)->startOfDay())
            ->selectRaw('DATE(creado_en) AS fecha, count(*) AS total')
            ->groupByRaw('DATE(creado_en)')
            ->pluck('total', 'fecha');

        $serie = [];
        for ($i = 13; $i >= 0; $i--) {
            $fecha = now()->subDays($i)->toDateString();
            $serie[] = ['fecha' => $fecha, 'total' => (int) ($filas[$fecha] ?? 0)];
        }

        return $serie;
    }

    private function usuariosPorRol(string $s, array $usuarios): array
    {
        if ($usuarios === []) {
            return [];
        }

        return DB::table("{$s}.usuario_roles as ur")
            ->join("{$s}.roles as r", 'r.id', '=', 'ur.rol_id')
            ->whereIn('ur.usuario_id', $usuarios)
            ->selectRaw('r.nombre, count(*) AS total')
            ->groupBy('r.nombre')
            ->orderByDesc('total')
            ->get()
            ->map(static fn ($f) => ['rol' => (string) $f->nombre, 'total' => (int) $f->total])
            ->all();
    }

    private function cartera(array $documentos, $cobros): array
    {
        $cobradoPorDocumento = [];
        foreach ($cobros as $cobro) {
            $id = (int) $cobro->id_documento_venta;
            $cobradoPorDocumento[$id] = ($cobradoPorDocumento[$id] ?? 0)
                + (float) ($cobro->monto_bob ?? 0)
                + (float) ($cobro->monto_usd ?? 0);
        }

        $carteraBob = 0.0;
        $carteraUsd = 0.0;
        $saldados = 0;
        foreach ($documentos as $documento) {
            $esUsd = (int) $documento->moneda_documento === 2;
            $monto = $esUsd ? (float) ($documento->monto_usd ?? 0) : (float) ($documento->monto_bob ?? 0);
            $saldo = max(0, round($monto - ($cobradoPorDocumento[(int) $documento->id] ?? 0), 2));
            if ($saldo <= 0.005) {
                $saldados++;
            }
            if ($esUsd) {
                $carteraUsd += $saldo;
            } else {
                $carteraBob += $saldo;
            }
        }

        return [
            'documentos' => count($documentos),
            'saldados' => $saldados,
            'saldo_bob' => round($carteraBob, 2),
            'saldo_usd' => round($carteraUsd, 2),
        ];
    }

    private function carteraVacia(): array
    {
        return ['documentos' => 0, 'saldados' => 0, 'saldo_bob' => 0, 'saldo_usd' => 0];
    }

    private function kpisVacios(): array
    {
        return [
            'empresas' => 0, 'empresas_activas' => 0, 'usuarios' => 0, 'usuarios_activos' => 0,
            'suscripciones_activas' => 0, 'suscripciones_pendientes' => 0, 'clientes' => 0,
            'documentos' => 0, 'comprobantes' => 0, 'comprobantes_contabilizados' => 0,
            'pagos_aprobados' => 0, 'pagos_totales' => 0, 'monto_aprobado' => 0,
            'ticket_promedio' => 0, 'tasa_cobro' => 0,
        ];
    }
}
