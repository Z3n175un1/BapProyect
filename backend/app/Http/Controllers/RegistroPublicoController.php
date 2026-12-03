<?php

namespace App\Http\Controllers;

use App\Models\EventoSeguridad;
use App\Services\NotificacionesCorreo;
use App\Services\SecretoService;
use App\Services\TotpService;
use App\Support\Schema;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

/**
 * FASE 4 — Registro público de empresas cliente (landing → register).
 *
 * Flujo del dueño: el visitante completa el recogedor de credenciales
 * (cuenta + empresa + plan), paga el monto del plan (QR/transferencia)
 * y adjunta el comprobante. Se crea:
 *   - cuenta SUPERVISOR inactiva (activo=false, 2FA preparado pendiente),
 *   - empresa + contacto,
 *   - suscripción en estado `pendiente_pago` (DDL del dueño),
 *   - pago en estado `pendiente` con la ruta del comprobante,
 *   - evento en historial_suscripciones.
 *
 * El SUPER ADMIN (rol ADMINISTRADOR) aprueba el pago en el módulo
 * Suscripción → pago `aprobado`, suscripción `activa`, cuenta activa.
 *
 * Endpoint PÚBLICO (sin token): validación estricta + unicidad (correo,
 * NIT). El monto SIEMPRE sale de la tabla planes; nunca del cliente.
 */
class RegistroPublicoController extends Controller
{
    public function __construct(
        private NotificacionesCorreo $correos,
        private SecretoService $secretos,
        private TotpService $totp,
    ) {}

    /* ===================================================================== */
    /* GET /api/registrarse/planes — planes vigentes y datos de pago          */
    /* ===================================================================== */
    public function planes(): JsonResponse
    {
        $s = Schema::activo();

        $planes = DB::table("{$s}.planes")
            ->where('activo', true)
            ->orderBy('duracion_meses')
            ->get(['plan_id', 'codigo', 'nombre', 'periodicidad', 'duracion_meses', 'precio', 'moneda', 'descripcion']);

        return response()->json([
            'planes' => $planes->map(fn ($p) => [
                'plan_id' => (int) $p->plan_id,
                'codigo' => (string) $p->codigo,
                'nombre' => (string) $p->nombre,
                'periodicidad' => (string) $p->periodicidad,
                'duracion_meses' => (int) $p->duracion_meses,
                'precio' => (float) $p->precio,
                'moneda' => (string) $p->moneda,
                'descripcion' => $p->descripcion,
            ])->all(),
            'pago' => [
                'whatsapp' => config('visualgas.pago.whatsapp'),
                'instrucciones' => config('visualgas.pago.instrucciones'),
            ],
        ]);
    }

    /* ===================================================================== */
    /* POST /api/registrarse — alta con pago pendiente (público)              */
    /* ===================================================================== */
    public function registrar(Request $request): JsonResponse
    {
        $validado = Validator::make($request->all(), [
            'cuenta.nombre' => ['required', 'string', 'min:2', 'max:80'],
            'cuenta.apellidos' => ['required', 'string', 'min:2', 'max:80'],
            'cuenta.correo' => ['required', 'email:rfc', 'max:120'],
            'cuenta.contrasena' => ['required', 'string', 'min:8', 'max:255'],
            'cuenta.confirmacion' => ['required', 'string', 'same:cuenta.contrasena'],
            'empresa.razon_social' => ['required', 'string', 'min:3', 'max:160'],
            'empresa.nit' => ['required', 'string', 'max:30'],
            'empresa.telefono' => ['required', 'string', 'max:15'],
            'empresa.direccion' => ['required', 'string', 'min:5', 'max:255'],
            'pago.plan_id' => ['required', 'integer'],
            'pago.comprobante_base64' => ['required', 'string'],
            'pago.nombre_archivo' => ['required', 'string', 'max:120'],
            'acuerdos.eula' => ['accepted'],
            'acuerdos.privacidad' => ['accepted'],
            'acuerdos.acuerdo' => ['accepted'],
        ], [
            'cuenta.confirmacion.same' => 'Las contraseñas no coinciden.',
            'cuenta.contrasena.min' => 'La contraseña debe tener al menos 8 caracteres.',
            'acuerdos.eula.accepted' => 'Debes aceptar el EULA para registrarte.',
            'acuerdos.privacidad.accepted' => 'Debes aceptar la Política de Privacidad para registrarte.',
            'acuerdos.acuerdo.accepted' => 'Debes confirmar que estás de acuerdo con las condiciones.',
        ])->validated();

        $s = Schema::activo();
        $correo = strtolower(trim($validado['cuenta']['correo']));
        $nit = strtoupper(trim($validado['empresa']['nit']));

        /* El plan vigente trae el precio: el monto SIEMPRE es del servidor. */
        $plan = DB::table("{$s}.planes")
            ->where('plan_id', $validado['pago']['plan_id'])
            ->where('activo', true)
            ->first();

        if (! $plan) {
            return response()->json(['message' => 'El plan indicado no existe o no está vigente.'], 422);
        }
        if ((float) $plan->precio <= 0) {
            return response()->json(['message' => 'El plan no tiene precio definido todavía.'], 422);
        }

        /* 1. Unicidades (correo y NIT) antes del costo alto. */
        if (DB::table("{$s}.usuarios")->where('correo', $correo)->exists()) {
            return response()->json(['message' => 'Ya existe una cuenta con ese correo.'], 409);
        }
        if (DB::table("{$s}.empresas")->where('nit', $nit)->exists()) {
            return response()->json(['message' => 'Ya existe una empresa registrada con ese NIT.'], 409);
        }

        /* 2. Comprobante: decodificar, validar tipo/tamaño y guardar. */
        $comprobante = $this->guardarComprobante(
            $validado['pago']['comprobante_base64'],
            $validado['pago']['nombre_archivo'],
        );
        if (is_string($comprobante) && str_starts_with($comprobante, 'ERROR:')) {
            return response()->json(['message' => substr($comprobante, 6)], 422);
        }

        $nombreCompleto = trim($validado['cuenta']['nombre'].' '.$validado['cuenta']['apellidos']);

        $solicitud = null;
        DB::transaction(function () use ($s, $validado, $correo, $nit, $nombreCompleto, $plan, $comprobante, &$solicitud) {
            /* Empresa cliente (contacto con el teléfono declarado). */
            $contactoId = DB::table("{$s}.contacto")->insertGetId([
                'telefono' => trim($validado['empresa']['telefono']),
                'direccion' => trim($validado['empresa']['direccion']),
                'creado_en' => now(),
                'actualizado_en' => now(),
            ]);

            $empresaId = DB::table("{$s}.empresas")->insertGetId([
                'razon_social' => trim($validado['empresa']['razon_social']),
                'nit' => $nit,
                'contacto_id' => $contactoId,
                'activo' => true,
                'creado_en' => now(),
                'actualizado_en' => now(),
            ]);

            /* Cuenta SUPERVISOR: se activa sólo al aprobar el pago. */
            $usuarioId = DB::table("{$s}.usuarios")->insertGetId([
                'correo' => $correo,
                'nombre_completo' => $nombreCompleto,
                'contrasena_hash' => Hash::make($validado['cuenta']['contrasena'], ['rounds' => 12]),
                'activo' => false,
                'requiere_cambio_contrasena' => false,
                'creado_en' => now(),
                'actualizado_en' => now(),
            ]);

            /* 2FA preparado pero pendiente de activación (puerta FASE F). */
            $secretoBase32 = $this->totp->generarSecretoBase32();
            DB::table("{$s}.seguridad_usuarios")->insert([
                'usuario_id' => $usuarioId,
                'totp_habilitado' => false,
                'totp_secreto_cifrado' => $this->secretos->cifrarSecretoTotp($secretoBase32),
                'creado_en' => now(),
                'actualizado_en' => now(),
            ]);

            for ($i = 0; $i < 8; $i++) {
                $codigo = strtoupper(str_replace('-', '', Str::random(10)));
                DB::table("{$s}.codigos_temporales")->insert([
                    'usuario_id' => $usuarioId,
                    'proposito' => '2FA_BACKUP',
                    'codigo_hash' => hash('sha256', $codigo),
                    'expiracion' => now()->addDays(90),
                    'uso_maximo' => 1,
                ]);
            }

            $supervisorId = DB::table("{$s}.roles")->where('codigo', 'SUPERVISOR')->value('id');
            DB::table("{$s}.usuario_roles")->insert([
                'usuario_id' => $usuarioId,
                'rol_id' => $supervisorId,
                'asignado_por' => null,
            ]);

            DB::table("{$s}.usuario_empresa")->insert([
                'usuario_id' => $usuarioId,
                'empresa_id' => $empresaId,
                'principal' => true,
                'activo' => true,
                'creado_en' => now(),
            ]);

            /* DDL del dueño: suscripción pendiente de pago. */
            $suscripcionId = DB::table("{$s}.suscripciones")->insertGetId([
                'empresa_id' => $empresaId,
                'plan_id' => (int) $plan->plan_id,
                'estado' => 'pendiente_pago',
                'created_at' => now(),
                'updated_at' => now(),
            ], 'suscripcion_id');

            /* Módulos incluidos en el plan (plan_modulos, hoy vacío). */
            $modulosPlan = DB::table("{$s}.plan_modulos")
                ->where('plan_id', $plan->plan_id)
                ->where('habilitado', true)
                ->get(['modulo_id']);
            foreach ($modulosPlan as $modulo) {
                DB::table("{$s}.suscripcion_modulos")->insert([
                    'suscripcion_id' => $suscripcionId,
                    'modulo_id' => (int) $modulo->modulo_id,
                    'habilitado' => true,
                    'restricciones' => '{}',
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            $pagoId = DB::table("{$s}.pagos")->insertGetId([
                'suscripcion_id' => $suscripcionId,
                'monto' => $plan->precio,
                'moneda' => $plan->moneda,
                'estado' => 'pendiente',
                'metodo_pago' => 'QR/TRANSFERENCIA',
                'comprobante' => $comprobante,
                'created_at' => now(),
                'updated_at' => now(),
            ], 'pago_id');

            DB::table("{$s}.historial_suscripciones")->insert([
                'suscripcion_id' => $suscripcionId,
                'evento' => 'SOLICITUD_REGISTRADA',
                'descripcion' => "Registro público de {$nombreCompleto} ({$correo}) con comprobante de pago.",
                'estado_anterior' => null,
                'estado_nuevo' => 'pendiente_pago',
                'fecha_evento' => now(),
            ]);

            $solicitud = [
                'suscripcion_id' => $suscripcionId,
                'pago_id' => $pagoId,
                'plan' => (string) $plan->codigo,
                'monto' => (float) $plan->precio,
                'moneda' => (string) $plan->moneda,
            ];
        });

        EventoSeguridad::create([
            'usuario_id' => null,
            'tipo_evento' => 'REGISTRO_SOLICITUD',
            'descripcion' => "Solicitud de registro (plan {$solicitud['plan']}) de {$nombreCompleto} ({$correo}).",
            'severidad' => 'INFO',
        ]);

        $this->correos->enviar(
            $correo,
            'Recibimos tu solicitud de VisualGas',
            $this->cuerpoSolicitudRecibida($nombreCompleto, $solicitud),
        );

        return response()->json([
            'message' => 'Solicitud registrada correctamente. Tu cuenta quedará activa en cuanto confirmemos el pago.',
            'solicitud' => $solicitud,
        ], 201);
    }

    /* ===================================================================== */
    /* Utilidades                                                            */
    /* ===================================================================== */

    /**
     * Decodifica y guarda el comprobante en storage/app/comprobantes.
     * Devuelve la ruta relativa o "ERROR:mensaje" cuando el archivo inválido.
     */
    private function guardarComprobante(string $base64, string $nombreArchivo): string
    {
        $maxBytes = (int) config('visualgas.comprobante.max_bytes');
        $mimesValidos = (array) config('visualgas.comprobante.mimes_validos');

        $contenido = base64_decode(preg_replace('/^data:[^;]+;base64,/', '', $base64), true);

        if ($contenido === false) {
            return 'ERROR:El comprobante no es un archivo válido.';
        }
        if (strlen($contenido) < 64) {
            return 'ERROR:El comprobante está vacío o dañado.';
        }
        if (strlen($contenido) > $maxBytes) {
            return 'ERROR:El comprobante supera el tamaño máximo (4 MB).';
        }

        /* Firma real del archivo (no confiar en la extensión del cliente). */
        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = (string) $finfo->buffer($contenido);
        if (! in_array($mime, $mimesValidos, true)) {
            return 'ERROR:El comprobante debe ser una imagen (JPG, PNG, WEBP) o un PDF.';
        }

        $extensiones = [
            'image/jpeg' => 'jpg', 'image/png' => 'png',
            'image/webp' => 'webp', 'application/pdf' => 'pdf',
        ];
        $nombre = 'cbte_'.now()->format('Ymd_His').'_'.Str::random(6).'.'.($extensiones[$mime] ?? 'bin');

        $rutaRelativa = 'comprobantes/'.$nombre;
        \Storage::disk('local')->put($rutaRelativa, $contenido);

        return $rutaRelativa;
    }

    private function cuerpoSolicitudRecibida(string $nombre, array $solicitud): string
    {
        $monto = number_format((float) $solicitud['monto'], 2).' '.$solicitud['moneda'];

        return '<div style="font-family:Arial,sans-serif;color:#1e293b">
            <h2 style="color:#0f172a">¡Gracias, '.e($nombre).'!</h2>
            <p>Recibimos tu solicitud de registro en <strong>VisualGas</strong> con el comprobante de pago.</p>
            <ul>
                <li><strong>Plan:</strong> '.e($solicitud['plan']).'</li>
                <li><strong>Monto:</strong> '.$monto.'</li>
                <li><strong>Estado:</strong> Pendiente de confirmación</li>
            </ul>
            <p>Nuestro equipo confirmará el pago y tu cuenta quedará activa. Te avisaremos por este medio.</p>
        </div>';
    }
}
