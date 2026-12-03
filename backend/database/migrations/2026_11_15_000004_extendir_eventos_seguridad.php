<?php

use App\Support\Schema as EsquemaVisualGas;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * FASE 4 — nuevos tipos de evento de seguridad para el ciclo de suscripción:
 * REGISTRO_SOLICITUD, SUSCRIPCION_CONFIRMADA y SUSCRIPCION_RECHAZADA.
 */
return new class extends Migration
{
    public function up(): void
    {
        $s = EsquemaVisualGas::activo();

        DB::statement("ALTER TABLE {$s}.eventos_seguridad DROP CONSTRAINT chk_eventos_tipo");

        DB::statement(
            "ALTER TABLE {$s}.eventos_seguridad ADD CONSTRAINT chk_eventos_tipo
             CHECK (tipo_evento = ANY (ARRAY['BLOQUEO_CUENTA'::varchar, 'INICIO_SESION'::varchar,
                'CIERRE_SESION'::varchar, 'TOKEN_INVALIDADO'::varchar, 'TOTP_CONFIGURADO'::varchar,
                'TOTP_DESHABILITADO'::varchar, 'CONTRASENA_ACTUALIZADA'::varchar,
                'PREGUNTA_ACTUALIZADA'::varchar, 'RECUPERACION_SOLICITADA'::varchar,
                'RECUPERACION_EXITOSA'::varchar, 'ACCESO_DENEGADO'::varchar,
                'REGISTRO_SOLICITUD'::varchar, 'SUSCRIPCION_CONFIRMADA'::varchar,
                'SUSCRIPCION_RECHAZADA'::varchar]))"
        );
    }

    public function down(): void
    {
        $s = EsquemaVisualGas::activo();

        DB::statement("ALTER TABLE {$s}.eventos_seguridad DROP CONSTRAINT chk_eventos_tipo");

        DB::statement(
            "ALTER TABLE {$s}.eventos_seguridad ADD CONSTRAINT chk_eventos_tipo
             CHECK (tipo_evento = ANY (ARRAY['BLOQUEO_CUENTA'::varchar, 'INICIO_SESION'::varchar,
                'CIERRE_SESION'::varchar, 'TOKEN_INVALIDADO'::varchar, 'TOTP_CONFIGURADO'::varchar,
                'TOTP_DESHABILITADO'::varchar, 'CONTRASENA_ACTUALIZADA'::varchar,
                'PREGUNTA_ACTUALIZADA'::varchar, 'RECUPERACION_SOLICITADA'::varchar,
                'RECUPERACION_EXITOSA'::varchar, 'ACCESO_DENEGADO'::varchar]))"
        );
    }
};
