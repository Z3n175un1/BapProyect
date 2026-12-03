<?php

use App\Support\Schema as EsquemaVisualGas;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;

/**
 * FASE 4 — Registro público y suscripción (plan del dueño, 15/11).
 *
 * 1. Rol SUPERVISOR: administra VisualGas DENTRO de la empresa contratante
 *    (usuarios, roles, actividades, reportes, estadísticas, auditoría,
 *    configuración y su suscripción). El ADMINISTRADOR sigue siendo el SUPER
 *    ADMIN (lado BAP S.R.L.: empresas cliente, módulos, pagos de la plataforma).
 * 2. Módulos nuevos: suscripcion (ACTIVO) y configuracion (EN_DESARROLLO).
 * 3. Matriz rol_modulos: SUPERVISOR según las funciones definidas por el
 *    dueño; ADMINISTRADOR también recibe suscripcion para gestionar todas
 *    las solicitudes de pago.
 * 4. Tabla solicitudes_registro: cola de altas con pago por QR/transferencia
 *    + comprobante. El SUPER ADMIN confirma → activa la cuenta (activo=true),
 *    crea la fila en usuarios_pagos (fecha_pago hoy, vencimiento por plan) y
 *    notifica por correo. Rechazo → queda en RECHAZADO con motivo.
 */
return new class extends Migration
{
    public function up(): void
    {
        $s = EsquemaVisualGas::activo();
        $ahora = now();

        /* ============================================================ */
        /* 1. Rol SUPERVISOR                                             */
        /* ============================================================ */
        $supervisorId = DB::table("{$s}.roles")->insertGetId([
            'codigo' => 'SUPERVISOR',
            'nombre' => 'Supervisor',
            'descripcion' => 'Administra el uso de VisualGas dentro de la empresa que contrata el servicio.',
            'es_administrador' => false,
            'creado_en' => $ahora,
            'actualizado_en' => $ahora,
        ]);

        /* ============================================================ */
        /* 2. Módulos nuevos                                             */
        /* ============================================================ */
        $suscripcionId = DB::table("{$s}.modulos")->insertGetId([
            'codigo' => 'suscripcion',
            'nombre' => 'Suscripción',
            'descripcion' => 'Información de la contratación, pagos y renovación del servicio.',
            'estado' => 'ACTIVO',
            'creado_en' => $ahora,
            'actualizado_en' => $ahora,
        ]);

        $configuracionId = DB::table("{$s}.modulos")->insertGetId([
            'codigo' => 'configuracion',
            'nombre' => 'Configuración',
            'descripcion' => 'Parámetros de la empresa dentro de VisualGas.',
            'estado' => 'EN_DESARROLLO',
            'creado_en' => $ahora,
            'actualizado_en' => $ahora,
        ]);

        /* ============================================================ */
        /* 3. Matriz rol_modulos: SUPERVISOR + suscripcion a ADMIN        */
        /* ============================================================ */
        $accesoSupervisor = [
            'usuarios_activos', 'creacion_roles',
            'consulta_actividades', 'consulta_ventas', 'consulta_cobros',
            'reportes', 'estadisticas', 'log',
            'suscripcion', 'configuracion',
        ];

        $modulosIds = DB::table("{$s}.modulos")->whereIn('codigo', $accesoSupervisor)->pluck('id');
        foreach ($modulosIds as $moduloId) {
            DB::table("{$s}.rol_modulos")->insert([
                'rol_id' => $supervisorId,
                'modulo_id' => $moduloId,
                'creado_en' => $ahora,
            ]);
        }

        /* El SUPER ADMIN administra todas las solicitudes (sin duplicar fila). */
        $adminYaTiene = DB::table("{$s}.rol_modulos")
            ->where('rol_id', 1)->where('modulo_id', $suscripcionId)->exists();
        if (! $adminYaTiene) {
            DB::table("{$s}.rol_modulos")->insert([
                'rol_id' => 1,
                'modulo_id' => $suscripcionId,
                'creado_en' => $ahora,
            ]);
        }

        /* ============================================================ */
        /* 4. Tabla solicitudes_registro (cola de pagos)                 */
        /* ============================================================ */
        Schema::create("{$s}.solicitudes_registro", function (Blueprint $table) use ($s) {
            $table->id();
            $table->unsignedBigInteger('usuario_id');
            $table->unsignedBigInteger('empresa_id');
            $table->string('plan', 10)->default('MENSUAL');
            $table->decimal('monto', 12, 2)->default(0);
            $table->string('comprobante', 255)->nullable();
            $table->string('estado', 12)->default('PENDIENTE');
            $table->string('motivo_rechazo', 255)->nullable();
            $table->unsignedBigInteger('confirmado_por')->nullable();
            $table->timestampTz('confirmado_en', 0)->nullable();
            $table->timestampTz('creado_en', 0)->useCurrent();
            $table->timestampTz('actualizado_en', 0)->useCurrent()->nullable();
            $table->foreign('usuario_id')->references('id')->on("{$s}.usuarios")->restrictOnDelete();
            $table->foreign('empresa_id')->references('id')->on("{$s}.empresas")->restrictOnDelete();
            $table->foreign('confirmado_por')->references('id')->on("{$s}.usuarios")->nullOnDelete();
            $table->index('estado', 'idx_solicitudes_registro_estado');
        });
    }

    public function down(): void
    {
        /* Cambios de catálogo sin reversión automática (decisión del dueño);
           la tabla nueva sí se elimina para permitir iterar en desarrollo. */
        $s = EsquemaVisualGas::activo();
        Schema::dropIfExists("{$s}.solicitudes_registro");

        DB::table("{$s}.rol_modulos")->whereIn('rol_id', function ($q) use ($s) {
            $q->select('id')->from("{$s}.roles")->where('codigo', 'SUPERVISOR');
        })->delete();

        DB::table("{$s}.roles")->where('codigo', 'SUPERVISOR')->delete();

        DB::table("{$s}.modulos")->whereIn('codigo', ['suscripcion', 'configuracion'])->delete();
    }
};
