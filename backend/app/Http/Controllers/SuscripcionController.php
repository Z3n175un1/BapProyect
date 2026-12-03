<?php

namespace App\Http\Controllers;

use App\Models\EventoSeguridad;
use App\Services\NotificacionesCorreo;
use App\Support\Schema;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Symfony\Component\HttpFoundation\Response;

/**
 * FASE 4 — Módulo `suscripcion` (suscripciones y pagos del servicio).
 *
 * - SUPERVISOR: ve su propia suscripción, sus pagos y su resumen.
 * - ADMINISTRADOR (SUPER ADMIN, lado BAP): lista TODAS las suscripciones,
 *   descarga comprobantes y aprueba/rechaza los pagos pendientes.
 *
 * Al aprobar el pago: `aprobado` → suscripción `activa` (fecha de inicio y
 * vencimiento según duracion_meses del plan), cuenta activada, módulos del
 * plan copiados a suscripcion_modulos, evento en historial y correo.
 * Al rechazar: pago `rechazado` con el motivo y correo al cliente; la
 * suscripción sigue `pendiente_pago` (puede subir otro comprobante).
 */
class SuscripcionController extends Controller
{
    public function __construct(private NotificacionesCorreo $correos) {}

    /* ===================================================================== */
    /* GET /api/suscripciones                                                */
    /*  - ADMINISTRADOR: todas (cola de pagos, pendientes primero).          */
    /*  - SUPERVISOR: la propia + resumen de vigencia.                       */
    /* ===================================================================== */
    public function listar(Request $request): JsonResponse
    {
        $usuario = $request->attributes->get('visualgas_usuario');
        $s = Schema::activo();

        $esAdmin = $this->esAdministrador((int) $usuario->id);

        if ($esAdmin) {
            $suscripciones = DB::table("{$s}.suscripciones as sub")
                ->join("{$s}.empresas as e", 'e.id', '=', 'sub.empresa_id')
                ->join("{$s}.planes as p", 'p.plan_id', '=', 'sub.plan_id')
                ->orderByRaw("CASE sub.estado WHEN 'pendiente_pago' THEN 0 WHEN 'activa' THEN 1 WHEN 'en_prorroga' THEN 2 ELSE 3 END")
                ->orderByDesc('sub.created_at')
                ->select([
                    'sub.suscripcion_id', 'sub.empresa_id', 'sub.plan_id', 'sub.estado',
                    'sub.fecha_inicio', 'sub.fecha_vencimiento', 'sub.fecha_fin_prorroga',
                    'sub.created_at', 'e.razon_social', 'e.nit',
                    'p.codigo as plan_codigo', 'p.nombre as plan_nombre', 'p.precio', 'p.moneda',
                ])
                ->get();
            /* El titular se resuelve aparte para no duplicar filas. */
            $titulares = DB::table("{$s}.usuario_empresa as ue")
                ->join("{$s}.usuarios as u", 'u.id', '=', 'ue.usuario_id')
                ->join("{$s}.usuario_roles as ur", 'ur.usuario_id', '=', 'u.id')
                ->join("{$s}.roles as r", 'r.id', '=', 'ur.rol_id')
                ->where('r.codigo', 'SUPERVISOR')
                ->where('ue.principal', true)
                ->get([
                    'ue.empresa_id', 'u.id as usuario_id', 'u.nombre_completo',
                    'u.correo', 'u.activo as usuario_activo',
                ])
                ->keyBy('empresa_id');

            $pagosPendientes = DB::table("{$s}.pagos")
                ->where('estado', 'pendiente')
                ->get()
                ->keyBy('suscripcion_id');

            return response()->json([
                'ambito' => 'TODAS',
                'suscripciones' => $suscripciones->map(function ($sub) use ($titulares, $pagosPendientes) {
                    $titular = $titulares->get($sub->empresa_id);
                    $pagoPendiente = $pagosPendientes->get($sub->suscripcion_id);

                    return [
                        'suscripcion_id' => (int) $sub->suscripcion_id,
                        'empresa_id' => (int) $sub->empresa_id,
                        'razon_social' => (string) $sub->razon_social,
                        'nit' => (string) $sub->nit,
                        'plan_id' => (int) $sub->plan_id,
                        'plan' => (string) $sub->plan_codigo,
                        'plan_nombre' => (string) $sub->plan_nombre,
                        'precio' => (float) $sub->precio,
                        'moneda' => (string) $sub->moneda,
                        'estado' => (string) $sub->estado,
                        'fecha_inicio' => $sub->fecha_inicio,
                        'fecha_vencimiento' => $sub->fecha_vencimiento,
                        'creado_en' => (string) $sub->created_at,
                        'titular' => $titular ? [
                            'usuario_id' => (int) $titular->usuario_id,
                            'nombre_completo' => (string) $titular->nombre_completo,
                            'correo' => (string) $titular->correo,
                            'usuario_activo' => (bool) $titular->usuario_activo,
                        ] : null,
                        'pago_pendiente' => $pagoPendiente ? [
                            'pago_id' => (int) $pagoPendiente->pago_id,
                            'monto' => (float) $pagoPendiente->monto,
                            'moneda' => (string) $pagoPendiente->moneda,
                            'metodo_pago' => $pagoPendiente->metodo_pago,
                            'tiene_comprobante' => (bool) $pagoPendiente->comprobante,
                        ] : null,
                    ];
                })->all(),
            ]);
        }

        /* SUPERVISOR: su propia suscripción. */
        $empresaIds = DB::table("{$s}.usuario_empresa")
            ->where('usuario_id', $usuario->id)
            ->where('activo', true)
            ->pluck('empresa_id');

        $propia = DB::table("{$s}.suscripciones as sub")
            ->join("{$s}.planes as p", 'p.plan_id', '=', 'sub.plan_id')
            ->join("{$s}.empresas as e", 'e.id', '=', 'sub.empresa_id')
            ->whereIn('sub.empresa_id', $empresaIds)
            ->orderByDesc('sub.created_at')
            ->first([
                'sub.suscripcion_id', 'sub.empresa_id', 'sub.estado',
                'sub.fecha_inicio', 'sub.fecha_vencimiento', 'sub.created_at',
                'p.codigo as plan', 'p.nombre as plan_nombre', 'p.precio', 'p.moneda', 'p.duracion_meses',
                'e.razon_social',
            ]);

        $pagos = $propia ? DB::table("{$s}.pagos")
            ->where('suscripcion_id', $propia->suscripcion_id)
            ->orderByDesc('created_at')
            ->get(['pago_id', 'monto', 'moneda', 'estado', 'metodo_pago', 'fecha_pago', 'created_at', 'comprobante'])
            ->map(fn ($p) => [
                'pago_id' => (int) $p->pago_id,
                'monto' => (float) $p->monto,
                'moneda' => (string) $p->moneda,
                'estado' => (string) $p->estado,
                'metodo_pago' => $p->metodo_pago,
                'fecha_pago' => $p->fecha_pago,
                'creado_en' => (string) $p->created_at,
                'tiene_comprobante' => (bool) $p->comprobante,
            ])->all() : [];

        $resumen = $propia ? [
            'plan' => (string) $propia->plan,
            'plan_nombre' => (string) $propia->plan_nombre,
            'precio' => (float) $propia->precio,
            'moneda' => (string) $propia->moneda,
            'estado' => (string) $propia->estado,
            'vencimiento' => $propia->fecha_vencimiento,
            'vigente' => $propia->estado === 'activa'
                || $propia->estado === 'en_prorroga',
        ] : null;

        return response()->json([
            'ambito' => 'PROPIA',
            'suscripcion' => $propia ? [
                'suscripcion_id' => (int) $propia->suscripcion_id,
                'empresa_id' => (int) $propia->empresa_id,
                'razon_social' => (string) $propia->razon_social,
                'plan' => (string) $propia->plan,
                'plan_nombre' => (string) $propia->plan_nombre,
                'precio' => (float) $propia->precio,
                'moneda' => (string) $propia->moneda,
                'duracion_meses' => (int) $propia->duracion_meses,
                'estado' => (string) $propia->estado,
                'fecha_inicio' => $propia->fecha_inicio,
                'fecha_vencimiento' => $propia->fecha_vencimiento,
                'creado_en' => (string) $propia->created_at,
            ] : null,
            'pagos' => $pagos,
            'resumen' => $resumen,
        ]);
    }

    /* ===================================================================== */
    /* GET /api/suscripciones/pagos/{pagoId}/comprobante                     */
    /* SUPER ADMIN o titular de la suscripción.                              */
    /* ===================================================================== */
    public function comprobante(Request $request, int $pagoId): Response
    {
        $usuario = $request->attributes->get('visualgas_usuario');
        $s = Schema::activo();

        $pago = DB::table("{$s}.pagos")->where('pago_id', $pagoId)->first();

        if (! $pago) {
            return response()->json(['message' => 'Pago no encontrado.'], 404);
        }

        $autorizado = $this->esAdministrador((int) $usuario->id);

        if (! $autorizado) {
            $autorizado = DB::table("{$s}.suscripciones as sub")
                ->join("{$s}.usuario_empresa as ue", 'ue.empresa_id', '=', 'sub.empresa_id')
                ->where('sub.suscripcion_id', $pago->suscripcion_id)
                ->where('ue.usuario_id', $usuario->id)
                ->where('ue.activo', true)
                ->exists();
        }

        if (! $autorizado) {
            return response()->json(['message' => 'No tienes acceso a este comprobante.'], 403);
        }

        if (! $pago->comprobante || ! Storage::disk('local')->exists($pago->comprobante)) {
            return response()->json(['message' => 'Comprobante no disponible.'], 404);
        }

        $contenido = Storage::disk('local')->get($pago->comprobante);
        $extension = pathinfo($pago->comprobante, PATHINFO_EXTENSION);
        $mime = [
            'jpg' => 'image/jpeg', 'png' => 'image/png',
            'webp' => 'image/webp', 'pdf' => 'application/pdf',
        ][$extension] ?? 'application/octet-stream';

        return response($contenido, 200, [
            'Content-Type' => $mime,
            'Content-Disposition' => 'attachment; filename="comprobante_pago_'.$pagoId.'.'.$extension.'"',
        ]);
    }

    /* ===================================================================== */
    /* POST /api/suscripciones/pagos/{pagoId}/confirmar (SUPER ADMIN)         */
    /* ===================================================================== */
    public function confirmar(Request $request, int $pagoId): JsonResponse
    {
        $admin = $request->attributes->get('visualgas_usuario');
        $s = Schema::activo();

        $pago = DB::table("{$s}.pagos")->where('pago_id', $pagoId)->first();

        if (! $pago) {
            return response()->json(['message' => 'Pago no encontrado.'], 404);
        }
        if ($pago->estado !== 'pendiente') {
            return response()->json(['message' => 'El pago ya fue procesado.'], 409);
        }

        $suscripcion = DB::table("{$s}.suscripciones")
            ->where('suscripcion_id', $pago->suscripcion_id)
            ->first();

        if (! $suscripcion || $suscripcion->estado !== 'pendiente_pago') {
            return response()->json(['message' => 'La suscripción no está pendiente de pago.'], 409);
        }

        $plan = DB::table("{$s}.planes")->where('plan_id', $suscripcion->plan_id)->first();

        DB::transaction(function () use ($s, $pago, $suscripcion, $plan, $admin) {
            DB::table("{$s}.pagos")
                ->where('pago_id', $pago->pago_id)
                ->update([
                    'estado' => 'aprobado',
                    'fecha_pago' => now(),
                    'updated_at' => now(),
                ]);

            DB::table("{$s}.suscripciones")
                ->where('suscripcion_id', $suscripcion->suscripcion_id)
                ->update([
                    'estado' => 'activa',
                    'fecha_inicio' => now(),
                    'fecha_vencimiento' => now()->addMonths((int) $plan->duracion_meses),
                    'updated_at' => now(),
                ]);

            /* Módulos del plan copiados a la suscripción (reemplaza los previos). */
            DB::table("{$s}.suscripcion_modulos")
                ->where('suscripcion_id', $suscripcion->suscripcion_id)
                ->delete();
            $modulosPlan = DB::table("{$s}.plan_modulos")
                ->where('plan_id', $plan->plan_id)
                ->where('habilitado', true)
                ->get(['modulo_id']);
            foreach ($modulosPlan as $modulo) {
                DB::table("{$s}.suscripcion_modulos")->insert([
                    'suscripcion_id' => $suscripcion->suscripcion_id,
                    'modulo_id' => (int) $modulo->modulo_id,
                    'habilitado' => true,
                    'restricciones' => '{}',
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            /* La cuenta del titular se activa. */
            $titularIds = DB::table("{$s}.usuario_empresa as ue")
                ->join("{$s}.usuario_roles as ur", 'ur.usuario_id', '=', 'ue.usuario_id')
                ->join("{$s}.roles as r", 'r.id', '=', 'ur.rol_id')
                ->where('ue.empresa_id', $suscripcion->empresa_id)
                ->where('r.codigo', 'SUPERVISOR')
                ->pluck('ue.usuario_id')
                ->unique();

            DB::table("{$s}.usuarios")
                ->whereIn('id', $titularIds)
                ->update(['activo' => true, 'actualizado_en' => now()]);

            DB::table("{$s}.historial_suscripciones")->insert([
                'suscripcion_id' => $suscripcion->suscripcion_id,
                'evento' => 'PAGO_APROBADO',
                'descripcion' => "Pago #{$pago->pago_id} de {$pago->monto} {$pago->moneda} aprobado; suscripción activada.",
                'estado_anterior' => $suscripcion->estado,
                'estado_nuevo' => 'activa',
                'detalles' => json_encode([
                    'pago_id' => (int) $pago->pago_id,
                    'aprobado_por' => (int) $admin->id,
                    'plan' => (string) $plan->codigo,
                ]),
                'fecha_evento' => now(),
            ]);
        });

        $titular = DB::table("{$s}.usuario_empresa as ue")
            ->join("{$s}.usuario_roles as ur", 'ur.usuario_id', '=', 'ue.usuario_id')
            ->join("{$s}.roles as r", 'r.id', '=', 'ur.rol_id')
            ->join("{$s}.usuarios as u", 'u.id', '=', 'ue.usuario_id')
            ->where('ue.empresa_id', $suscripcion->empresa_id)
            ->where('r.codigo', 'SUPERVISOR')
            ->where('ue.principal', true)
            ->first(['u.id', 'u.nombre_completo', 'u.correo']);

        EventoSeguridad::create([
            'usuario_id' => $admin->id,
            'tipo_evento' => 'SUSCRIPCION_CONFIRMADA',
            'descripcion' => "Pago {$pagoId} aprobado (suscripción {$suscripcion->suscripcion_id}): titular {$titular?->correo} activado.",
            'severidad' => 'INFO',
        ]);

        if ($titular) {
            $codigos = $this->codigosRespaldoVigentes((int) $titular->id);

            $this->correos->enviar(
                (string) $titular->correo,
                'Tu cuenta de VisualGas está activa',
                $this->cuerpoConfirmacion($titular->nombre_completo, $plan, $codigos),
            );
        }

        return response()->json(['message' => 'Pago aprobado: suscripción activa y cuenta del titular habilitada.']);
    }

    /* ===================================================================== */
    /* POST /api/suscripciones/pagos/{pagoId}/rechazar (SUPER ADMIN)          */
    /* ===================================================================== */
    public function rechazar(Request $request, int $pagoId): JsonResponse
    {
        $admin = $request->attributes->get('visualgas_usuario');
        $s = Schema::activo();

        $validado = Validator::make($request->all(), [
            'motivo' => ['required', 'string', 'min:4', 'max:255'],
        ])->validated();

        $pago = DB::table("{$s}.pagos")->where('pago_id', $pagoId)->first();

        if (! $pago) {
            return response()->json(['message' => 'Pago no encontrado.'], 404);
        }
        if ($pago->estado !== 'pendiente') {
            return response()->json(['message' => 'El pago ya fue procesado.'], 409);
        }

        DB::transaction(function () use ($s, $pago, $validado, $admin) {
            DB::table("{$s}.pagos")
                ->where('pago_id', $pago->pago_id)
                ->update([
                    'estado' => 'rechazado',
                    'updated_at' => now(),
                ]);

            DB::table("{$s}.historial_suscripciones")->insert([
                'suscripcion_id' => $pago->suscripcion_id,
                'evento' => 'PAGO_RECHAZADO',
                'descripcion' => "Pago #{$pago->pago_id} rechazado: {$validado['motivo']}",
                'estado_anterior' => 'pendiente_pago',
                'estado_nuevo' => 'pendiente_pago',
                'detalles' => json_encode([
                    'pago_id' => (int) $pago->pago_id,
                    'rechazado_por' => (int) $admin->id,
                    'motivo' => $validado['motivo'],
                ]),
                'fecha_evento' => now(),
            ]);
        });

        $titular = DB::table("{$s}.usuario_empresa as ue")
            ->join("{$s}.usuario_roles as ur", 'ur.usuario_id', '=', 'ue.usuario_id')
            ->join("{$s}.roles as r", 'r.id', '=', 'ur.rol_id')
            ->join("{$s}.usuarios as u", 'u.id', '=', 'ue.usuario_id')
            ->where('ue.empresa_id', DB::table("{$s}.suscripciones")->where('suscripcion_id', $pago->suscripcion_id)->value('empresa_id'))
            ->where('r.codigo', 'SUPERVISOR')
            ->where('ue.principal', true)
            ->first(['u.nombre_completo', 'u.correo']);

        EventoSeguridad::create([
            'usuario_id' => $admin->id,
            'tipo_evento' => 'SUSCRIPCION_RECHAZADA',
            'descripcion' => "Pago {$pagoId} rechazado: {$validado['motivo']}",
            'severidad' => 'INFO',
        ]);

        if ($titular) {
            $this->correos->enviar(
                (string) $titular->correo,
                'Tu pago de VisualGas fue rechazado',
                '<div style="font-family:Arial,sans-serif;color:#1e293b">
                    <h2 style="color:#0f172a">Hola, '.e($titular->nombre_completo).'</h2>
                    <p>Tu pago para activar VisualGas fue <strong>rechazado</strong>.</p>
                    <p><strong>Motivo:</strong> '.e($validado['motivo']).'</p>
                    <p>Puedes subir un nuevo comprobante o contactarnos por WhatsApp.</p>
                </div>',
            );
        }

        return response()->json(['message' => 'Pago rechazado. La suscripción sigue pendiente de pago.']);
    }

    /* ===================================================================== */
    /* Utilidades                                                            */
    /* ===================================================================== */

    private function esAdministrador(int $usuarioId): bool
    {
        $s = Schema::activo();

        return DB::table("{$s}.usuario_roles as ur")
            ->join("{$s}.roles as r", 'r.id', '=', 'ur.rol_id')
            ->where('ur.usuario_id', $usuarioId)
            ->where('r.es_administrador', true)
            ->exists();
    }

    private function codigosRespaldoVigentes(int $usuarioId): int
    {
        $s = Schema::activo();

        return (int) DB::table("{$s}.codigos_temporales")
            ->where('usuario_id', $usuarioId)
            ->where('proposito', '2FA_BACKUP')
            ->whereNull('usado_en')
            ->where('expiracion', '>', now())
            ->count();
    }

    private function cuerpoConfirmacion(string $nombre, object $plan, int $codigos): string
    {
        return '<div style="font-family:Arial,sans-serif;color:#1e293b">
            <h2 style="color:#0f172a">¡Tu cuenta está activa, '.e($nombre).'!</h2>
            <p>Confirmamos el pago. Ya puedes usar VisualGas.</p>
            <ul>
                <li><strong>Plan:</strong> '.e($plan->nombre).' ('.e($plan->codigo).', '.(int) $plan->duracion_meses.' mes(es))</li>
                <li><strong>Códigos de respaldo 2FA vigentes:</strong> '.$codigos.'</li>
            </ul>
            <p>Al ingresar por primera vez se te pedirá activar el segundo factor (2FA) con tu app autenticadora.</p>
        </div>';
    }
}
