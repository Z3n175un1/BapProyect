<?php

namespace App\Http\Controllers;

use App\Support\Schema;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

/**
 * Módulo `log` — bitácora unificada de actividad del sistema.
 *
 * Combina los eventos de seguridad con la actividad de negocio
 * (empresas, usuarios, pagos, suscripciones, comprobantes, módulos y
 * respaldos) en una sola línea de tiempo paginada y filtrable.
 */
class LogController extends Controller
{
    private const POR_PAGINA_MAX = 100;

    public function listar(Request $request): JsonResponse
    {
        $validado = $this->validarFiltros($request);

        $eventos = $this->filtrar($this->recolectar(Schema::activo()), $validado);

        $total = count($eventos);
        $pagina = (int) $validado['pagina'];
        $porPagina = (int) $validado['por_pagina'];
        $paginas = (int) max(1, ceil($total / max(1, $porPagina)));
        $desde = ($pagina - 1) * $porPagina;

        return response()->json([
            'total' => $total,
            'pagina' => $pagina,
            'por_pagina' => $porPagina,
            'paginas' => $paginas,
            'eventos' => array_slice($eventos, $desde, $porPagina),
            'resumen' => $this->resumen($eventos),
            'tipos' => $this->tipos(Schema::activo()),
            'por_dia' => $this->porDia($eventos),
        ]);
    }

    /* GET /api/log/pdf — bitácora en PDF (responde a los mismos filtros). */
    public function pdf(Request $request): mixed
    {
        $validado = $this->validarFiltros($request);
        $eventos = array_slice($this->filtrar($this->recolectar(Schema::activo()), $validado), 0, 500);

        $filas = array_map(static fn (array $e): array => [
            'id' => $e['id'],
            'fecha' => $e['creado_en'] !== '' ? date('d/m/Y H:i', strtotime($e['creado_en'])) : '—',
            'origen' => $e['origen'],
            'tipo' => $e['tipo_evento'],
            'severidad' => $e['severidad'],
            'usuario' => $e['usuario'] !== null
                ? $e['usuario']['nombre'].' ('.$e['usuario']['correo'].')'
                : '—',
            'descripcion' => $e['descripcion'] !== '' ? $e['descripcion'] : '—',
            'ip' => $e['direccion_ip'] ?? '—',
        ], $eventos);

        $pdf = Pdf::loadView('pdf.log', [
            'filas' => $filas,
            'generado' => now()->format('d/m/Y H:i'),
        ])->setPaper('a4', 'landscape');

        return $pdf->download('log_visualgas.pdf');
    }

    /* ------------------------------------------------------------------ */
    /* Recolección de actividad de todas las fuentes                       */
    /* ------------------------------------------------------------------ */

    private function recolectar(string $s): array
    {
        $eventos = [];

        /* 1. Eventos de seguridad registrados explícitamente. */
        $seguridad = DB::table("{$s}.eventos_seguridad as e")
            ->leftJoin("{$s}.usuarios as u", 'u.id', '=', 'e.usuario_id')
            ->orderByDesc('e.creado_en')
            ->limit(1500)
            ->get([
                'e.id', 'e.tipo_evento', 'e.severidad', 'e.descripcion',
                'e.direccion_ip', 'e.agente_usuario', 'e.creado_en',
                'u.nombre_completo AS usuario_nombre', 'u.correo AS usuario_correo',
            ]);

        foreach ($seguridad as $fila) {
            $eventos[] = $this->evento(
                'seguridad', 'seg-'.$fila->id, (string) $fila->tipo_evento,
                (string) $fila->severidad, (string) ($fila->descripcion ?? ''),
                $fila->creado_en,
                $fila->usuario_correo !== null
                    ? ['nombre' => (string) $fila->usuario_nombre, 'correo' => (string) $fila->usuario_correo]
                    : null,
                $fila->direccion_ip,
                $fila->agente_usuario,
            );
        }

        /* 2. Empresas registradas. */
        foreach (DB::table("{$s}.empresas")->orderByDesc('creado_en')->limit(1000)
            ->get(['id', 'razon_social', 'creado_en']) as $fila) {
            $eventos[] = $this->evento(
                'empresas', 'emp-'.$fila->id, 'EMPRESA_REGISTRADA', 'INFO',
                'Empresa «'.$fila->razon_social.'» registrada en la plataforma.',
                $fila->creado_en,
            );
        }

        /* 3. Usuarios creados. */
        foreach (DB::table("{$s}.usuarios")->orderByDesc('creado_en')->limit(1000)
            ->get(['id', 'nombre_completo', 'correo', 'creado_en']) as $fila) {
            $eventos[] = $this->evento(
                'usuarios', 'usr-'.$fila->id, 'USUARIO_CREADO', 'INFO',
                'Usuario «'.$fila->nombre_completo.'» ('.$fila->correo.') creado.',
                $fila->creado_en,
                ['nombre' => (string) $fila->nombre_completo, 'correo' => (string) $fila->correo],
            );
        }

        /* 4. Pagos de suscripción. */
        $pagos = DB::table("{$s}.pagos as pg")
            ->join("{$s}.suscripciones as sus", 'sus.suscripcion_id', '=', 'pg.suscripcion_id')
            ->join("{$s}.empresas as e", 'e.id', '=', 'sus.empresa_id')
            ->orderByDesc('pg.created_at')
            ->limit(1000)
            ->get(['pg.pago_id', 'pg.monto', 'pg.moneda', 'pg.estado', 'pg.created_at', 'e.razon_social']);

        foreach ($pagos as $fila) {
            $estado = strtolower((string) $fila->estado);
            [$tipo, $severidad] = match ($estado) {
                'aprobado' => ['PAGO_APROBADO', 'INFO'],
                'rechazado' => ['PAGO_RECHAZADO', 'ADVERTENCIA'],
                default => ['PAGO_REGISTRADO', 'INFO'],
            };
            $eventos[] = $this->evento(
                'pagos', 'pago-'.$fila->pago_id, $tipo, $severidad,
                'Pago de '.number_format((float) $fila->monto, 2, '.', ',').' '.$fila->moneda
                    .' de «'.$fila->razon_social.'» — '.$estado.'.',
                $fila->created_at,
            );
        }

        /* 5. Suscripciones creadas. */
        $suscripciones = DB::table("{$s}.suscripciones as sus")
            ->join("{$s}.empresas as e", 'e.id', '=', 'sus.empresa_id')
            ->orderByDesc('sus.created_at')
            ->limit(1000)
            ->get(['sus.suscripcion_id', 'sus.estado', 'sus.created_at', 'e.razon_social']);

        foreach ($suscripciones as $fila) {
            $eventos[] = $this->evento(
                'suscripciones', 'sus-'.$fila->suscripcion_id, 'SUSCRIPCION_CREADA', 'INFO',
                'Suscripción de «'.$fila->razon_social.'» creada en estado '.$fila->estado.'.',
                $fila->created_at,
            );
        }

        /* 6. Comprobantes contables. */
        $comprobantes = DB::table("{$s}.comprobantes as c")
            ->join("{$s}.empresas as e", 'e.id', '=', 'c.empresa_id')
            ->orderByDesc('c.created_at')
            ->limit(1000)
            ->get(['c.comprobante_id', 'c.numero', 'c.estado', 'c.created_at', 'e.razon_social']);

        foreach ($comprobantes as $fila) {
            $estado = strtoupper((string) $fila->estado);
            $anulado = $estado === 'ANULADO';
            $eventos[] = $this->evento(
                'comprobantes', 'comp-'.$fila->comprobante_id,
                $anulado ? 'COMPROBANTE_ANULADO' : 'COMPROBANTE_EMITIDO',
                $anulado ? 'ADVERTENCIA' : 'INFO',
                'Comprobante N° '.$fila->numero.' de «'.$fila->razon_social.'» ('.$estado.').',
                $fila->created_at,
            );
        }

        /* 7. Historial de suscripciones. */
        $historial = DB::table("{$s}.historial_suscripciones as h")
            ->join("{$s}.suscripciones as sus", 'sus.suscripcion_id', '=', 'h.suscripcion_id')
            ->join("{$s}.empresas as e", 'e.id', '=', 'sus.empresa_id')
            ->orderByDesc('h.fecha_evento')
            ->limit(1000)
            ->get(['h.historial_id', 'h.evento', 'h.descripcion', 'h.estado_nuevo', 'h.fecha_evento', 'e.razon_social']);

        foreach ($historial as $fila) {
            $eventos[] = $this->evento(
                'suscripciones', 'hist-'.$fila->historial_id,
                strtoupper((string) $fila->evento), 'INFO',
                $fila->descripcion !== null && $fila->descripcion !== ''
                    ? (string) $fila->descripcion
                    : 'Evento de suscripción de «'.$fila->razon_social.'» ('.($fila->estado_nuevo ?? '—').').',
                $fila->fecha_evento,
            );
        }

        /* 8. Cambios de módulos habilitados. */
        $modulos = DB::table("{$s}.modulos_habilitados_historial as h")
            ->leftJoin("{$s}.usuarios as u", 'u.id', '=', 'h.cambiado_por')
            ->join("{$s}.modulos as m", 'm.id', '=', 'h.modulo_id')
            ->orderByDesc('h.registrado_en')
            ->limit(1000)
            ->get([
                'h.id', 'h.estado_nuevo', 'h.registrado_en',
                'm.nombre AS modulo_nombre', 'u.nombre_completo AS usuario_nombre', 'u.correo AS usuario_correo',
            ]);

        foreach ($modulos as $fila) {
            $eventos[] = $this->evento(
                'modulos', 'mod-'.$fila->id, 'MODULO_HABILITADO_CAMBIADO', 'INFO',
                'Módulo «'.$fila->modulo_nombre.'» cambiado a '.($fila->estado_nuevo ? 'habilitado' : 'deshabilitado')
                    .($fila->usuario_correo !== null ? ' por '.$fila->usuario_nombre : '').'.',
                $fila->registrado_en,
                $fila->usuario_correo !== null
                    ? ['nombre' => (string) $fila->usuario_nombre, 'correo' => (string) $fila->usuario_correo]
                    : null,
            );
        }

        /* 9. Respaldos generados. */
        foreach (DB::table("{$s}.respaldos")->orderByDesc('creado_en')->limit(1000)
            ->get(['id', 'nombre', 'estado', 'creado_en']) as $fila) {
            $eventos[] = $this->evento(
                'respaldos', 'resp-'.$fila->id, 'RESPALDO_GENERADO', 'INFO',
                'Respaldo «'.$fila->nombre.'» ('.$fila->estado.').',
                $fila->creado_en,
            );
        }

        usort($eventos, static fn (array $a, array $b) => strtotime($b['creado_en']) <=> strtotime($a['creado_en']));

        return $eventos;
    }

    private function evento(
        string $origen,
        string $id,
        string $tipo,
        string $severidad,
        string $descripcion,
        mixed $creadoEn,
        ?array $usuario = null,
        ?string $ip = null,
        ?string $agente = null,
    ): array {
        return [
            'id' => $id,
            'origen' => $origen,
            'tipo_evento' => $tipo,
            'severidad' => $severidad,
            'descripcion' => $descripcion,
            'usuario' => $usuario,
            'direccion_ip' => $ip,
            'agente_usuario' => $agente,
            'creado_en' => $creadoEn !== null ? (string) $creadoEn : '',
        ];
    }

    /* ------------------------------------------------------------------ */
    /* Filtros, resumen y series                                           */
    /* ------------------------------------------------------------------ */

    private function filtrar(array $eventos, array $f): array
    {
        $aguja = mb_strtolower(trim((string) ($f['busqueda'] ?? '')));

        return array_values(array_filter($eventos, static function (array $e) use ($f, $aguja): bool {
            if (($f['tipo'] ?? '') !== '' && $e['tipo_evento'] !== $f['tipo']) {
                return false;
            }
            if (($f['severidad'] ?? '') !== '' && $e['severidad'] !== $f['severidad']) {
                return false;
            }
            $fecha = substr($e['creado_en'], 0, 10);
            if (($f['desde'] ?? '') !== '' && $fecha < $f['desde']) {
                return false;
            }
            if (($f['hasta'] ?? '') !== '' && $fecha > $f['hasta']) {
                return false;
            }
            if ($aguja !== '') {
                $texto = mb_strtolower(
                    $e['tipo_evento'].' '.$e['descripcion'].' '.($e['usuario']['nombre'] ?? '')
                    .' '.($e['usuario']['correo'] ?? '').' '.($e['direccion_ip'] ?? '')
                );
                if (! str_contains($texto, $aguja)) {
                    return false;
                }
            }

            return true;
        }));
    }

    private function resumen(array $eventos): array
    {
        $porSeveridad = ['INFO' => 0, 'ADVERTENCIA' => 0, 'CRITICO' => 0];
        $porOrigen = [];
        $porTipo = [];

        foreach ($eventos as $e) {
            $porSeveridad[$e['severidad']] = ($porSeveridad[$e['severidad']] ?? 0) + 1;
            $porOrigen[$e['origen']] = ($porOrigen[$e['origen']] ?? 0) + 1;
            $porTipo[$e['tipo_evento']] = ($porTipo[$e['tipo_evento']] ?? 0) + 1;
        }

        arsort($porOrigen);
        arsort($porTipo);

        return [
            'total' => count($eventos),
            'info' => $porSeveridad['INFO'],
            'advertencia' => $porSeveridad['ADVERTENCIA'],
            'critico' => $porSeveridad['CRITICO'],
            'por_origen' => array_map(
                static fn (string $origen, int $total) => ['origen' => $origen, 'total' => $total],
                array_keys($porOrigen),
                array_values($porOrigen),
            ),
            'top_tipos' => array_map(
                static fn (string $tipo, int $total) => ['tipo' => $tipo, 'total' => $total],
                array_slice(array_keys($porTipo), 0, 6),
                array_slice(array_values($porTipo), 0, 6),
            ),
        ];
    }

    private function tipos(string $s): array
    {
        $tipos = [
            'INICIO_SESION', 'CIERRE_SESION', 'ACCESO_DENEGADO', 'BLOQUEO_CUENTA',
            'CONTRASENA_ACTUALIZADA', 'TOTP_CONFIGURADO', 'TOTP_DESHABILITADO',
            'RECUPERACION_SOLICITADA', 'RECUPERACION_EXITOSA',
            'REGISTRO_SOLICITUD', 'SUSCRIPCION_CONFIRMADA', 'SUSCRIPCION_RECHAZADA',
            'EMPRESA_REGISTRADA', 'USUARIO_CREADO', 'PAGO_REGISTRADO',
            'PAGO_APROBADO', 'PAGO_RECHAZADO', 'SUSCRIPCION_CREADA',
            'COMPROBANTE_EMITIDO', 'COMPROBANTE_ANULADO', 'MODULO_HABILITADO_CAMBIADO',
            'RESPALDO_GENERADO',
        ];

        $enBase = DB::table("{$s}.eventos_seguridad")
            ->select('tipo_evento')->distinct()->pluck('tipo_evento')
            ->map(static fn ($t) => (string) $t)->all();

        $todos = array_values(array_unique(array_merge($tipos, $enBase)));
        sort($todos);

        return $todos;
    }

    private function porDia(array $eventos): array
    {
        $conteo = [];
        foreach ($eventos as $e) {
            $fecha = substr($e['creado_en'], 0, 10);
            if ($fecha !== '') {
                $conteo[$fecha] = ($conteo[$fecha] ?? 0) + 1;
            }
        }

        $serie = [];
        for ($i = 13; $i >= 0; $i--) {
            $fecha = now()->subDays($i)->toDateString();
            $serie[] = ['fecha' => $fecha, 'total' => (int) ($conteo[$fecha] ?? 0)];
        }

        return $serie;
    }

    private function validarFiltros(Request $request): array
    {
        return Validator::make($request->query(), [
            'pagina' => ['nullable', 'integer', 'min:1'],
            'por_pagina' => ['nullable', 'integer', 'min:1', 'max:'.self::POR_PAGINA_MAX],
            'tipo' => ['nullable', 'string', 'max:48'],
            'severidad' => ['nullable', 'string', 'in:INFO,ADVERTENCIA,CRITICO'],
            'desde' => ['nullable', 'date'],
            'hasta' => ['nullable', 'date'],
            'busqueda' => ['nullable', 'string', 'max:80'],
        ])->validated() + [
            'pagina' => 1,
            'por_pagina' => 25,
            'tipo' => '',
            'severidad' => '',
            'desde' => '',
            'hasta' => '',
            'busqueda' => '',
        ];
    }
}
