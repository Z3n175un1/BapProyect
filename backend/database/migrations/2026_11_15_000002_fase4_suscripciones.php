<?php

use App\Support\Schema as EsquemaVisualGas;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;

/**
 * FASE 4 â€” DDL de suscripciones definido por el dueÃ±o (15/11).
 *
 * Implementa EXACTAMENTE el DDL del dueÃ±o (planes, plan_modulos,
 * suscripciones, suscripcion_modulos, pagos, transacciones_pasarela,
 * historial_suscripciones + su tabla modulos del catÃ¡logo de suscripciÃ³n,
 * decisiÃ³n explÃ­cita: catÃ¡logo NUEVO paralelo al de autorizaciÃ³n).
 *
 * Adaptaciones obligadas por la BD real:
 *  - Las tablas se crean en el esquema que resuelve Schema::t() (DB_SCHEMA):
 *    `test` en desarrollo, `global` en producciÃ³n (el esquema global aÃºn no
 *    existe en esta BD y empresas vive en test).
 *  - empresas FK apunta a su PK real `id` (aquÃ­ no existe empresas.empresa_id).
 *  - Se agrega la columna `comprobante` a pagos: el flujo del dueÃ±o exige
 *    adjuntar el comprobante del pago QR/transferencia y el DDL no lo
 *    contemplaba.
 *  - Se retira test.solicitudes_registro (fue un prototipo de esta misma
 *    fase, sin datos) porque este DDL la reemplaza.
 *
 * Sin seeds: los planes y sus mÃ³dulos los define el dueÃ±o despuÃ©s
 * (anotado: MENSUAL bÃ¡sico / ANUAL completo).
 */
return new class extends Migration
{
    public function up(): void
    {
        $s = EsquemaVisualGas::activo();

        /* Prototipo anterior de esta fase (sin datos): reemplazado por este DDL. */
        Schema::dropIfExists("{$s}.solicitudes_registro");

        /* ============================================================ */
        /* 01. CatÃ¡logo de mÃ³dulos de SUSCRIPCIÃ“N (nuevo, paralelo)      */
        /* ============================================================ */
        Schema::create("{$s}.modulo_suscripciones", function (Blueprint $table) use ($s) {
            /* Nombre tÃ©cnico: evita chocar con el catÃ¡logo real de
               autorizaciÃ³n ({$s}.modulos) mientras respeta la estructura
               del DDL del dueÃ±o (modulo_id, codigo, nombre, activo...). */
            $table->bigInteger('modulo_id')->primary();
            $table->string('codigo', 60)->unique();
            $table->string('nombre', 100);
            $table->text('descripcion')->nullable();
            $table->boolean('activo')->default(true);
            $table->timestampTz('created_at', 0)->useCurrent();
            $table->timestampTz('updated_at', 0)->useCurrent();
        });

        /* ============================================================ */
        /* 02. PLANES DE SUSCRIPCION                                     */
        /* ============================================================ */
        Schema::create("{$s}.planes", function (Blueprint $table) use ($s) {
            $table->bigInteger('plan_id')->primary();
            $table->string('codigo', 30)->unique();
            $table->string('nombre', 100);
            $table->string('periodicidad', 20);
            $table->smallInteger('duracion_meses');
            $table->decimal('precio', 12, 2)->default(0);
            $table->char('moneda', 3)->default('BOB');
            $table->text('descripcion')->nullable();
            $table->boolean('activo')->default(true);
            $table->timestampTz('created_at', 0)->useCurrent();
            $table->timestampTz('updated_at', 0)->useCurrent();
        });

        DB::statement("ALTER TABLE {$s}.planes ADD CONSTRAINT chk_planes_duracion CHECK (duracion_meses IN (1, 12))");
        DB::statement("ALTER TABLE {$s}.planes ADD CONSTRAINT chk_planes_precio_positivo CHECK (precio >= 0)");
        DB::statement(
            "ALTER TABLE {$s}.planes ADD CONSTRAINT chk_plan_periodicidad_duracion
             CHECK ((periodicidad = 'mensual' AND duracion_meses = 1) OR (periodicidad = 'anual' AND duracion_meses = 12))"
        );

        /* ============================================================ */
        /* 03. MODULOS INCLUIDOS EN CADA PLAN                            */
        /* ============================================================ */
        Schema::create("{$s}.plan_modulos", function (Blueprint $table) use ($s) {
            $table->bigInteger('plan_id');
            $table->bigInteger('modulo_id');
            $table->boolean('habilitado')->default(true);
            $table->primary(['plan_id', 'modulo_id']);
            $table->foreign('plan_id')->references('plan_id')->on("{$s}.planes")->restrictOnDelete();
            $table->foreign('modulo_id')->references('modulo_id')->on("{$s}.modulo_suscripciones")->restrictOnDelete();
        });

        /* ============================================================ */
        /* 04. SUSCRIPCIONES DE EMPRESAS                                 */
        /* ============================================================ */
        Schema::create("{$s}.suscripciones", function (Blueprint $table) use ($s) {
            $table->bigInteger('suscripcion_id')->primary();
            $table->bigInteger('empresa_id');
            $table->bigInteger('plan_id');
            $table->string('estado', 25)->default('pendiente_pago');
            $table->timestampTz('fecha_inicio', 0)->nullable();
            $table->timestampTz('fecha_vencimiento', 0)->nullable();
            $table->timestampTz('fecha_fin_prorroga', 0)->nullable();
            $table->timestampTz('fecha_cancelacion', 0)->nullable();
            $table->timestampTz('created_at', 0)->useCurrent();
            $table->timestampTz('updated_at', 0)->useCurrent();

            $table->foreign('empresa_id')->references('id')->on("{$s}.empresas")->restrictOnDelete();
            $table->foreign('plan_id')->references('plan_id')->on("{$s}.planes")->restrictOnDelete();
        });

        DB::statement(
            "ALTER TABLE {$s}.suscripciones ADD CONSTRAINT chk_suscripciones_estado
             CHECK (estado IN ('pendiente_pago','activa','en_prorroga','suspendida','cancelada','vencida'))"
        );
        DB::statement(
            "ALTER TABLE {$s}.suscripciones ADD CONSTRAINT chk_fechas_suscripcion
             CHECK (fecha_inicio IS NULL OR fecha_vencimiento IS NULL OR fecha_vencimiento > fecha_inicio)"
        );
        DB::statement(
            "ALTER TABLE {$s}.suscripciones ADD CONSTRAINT chk_fecha_fin_prorroga
             CHECK (fecha_fin_prorroga IS NULL OR fecha_vencimiento IS NULL OR fecha_fin_prorroga >= fecha_vencimiento)"
        );

        /* Una empresa solo puede tener UNA suscripciÃ³n pendiente, activa o en prÃ³rroga. */
        DB::statement(
            "CREATE UNIQUE INDEX IF NOT EXISTS uq_suscripcion_empresa_vigente
             ON {$s}.suscripciones (empresa_id)
             WHERE estado IN ('pendiente_pago','activa','en_prorroga')"
        );

        /* ============================================================ */
        /* 05. MODULOS HABILITADOS POR SUSCRIPCION                       */
        /* ============================================================ */
        Schema::create("{$s}.suscripcion_modulos", function (Blueprint $table) use ($s) {
            $table->bigInteger('suscripcion_id');
            $table->bigInteger('modulo_id');
            $table->boolean('habilitado')->default(true);
            $table->jsonb('restricciones')->default('{}');
            $table->timestampTz('created_at', 0)->useCurrent();
            $table->timestampTz('updated_at', 0)->useCurrent();
            $table->primary(['suscripcion_id', 'modulo_id']);
            $table->foreign('suscripcion_id')->references('suscripcion_id')->on("{$s}.suscripciones")->restrictOnDelete();
            $table->foreign('modulo_id')->references('modulo_id')->on("{$s}.modulo_suscripciones")->restrictOnDelete();
        });

        DB::statement("ALTER TABLE {$s}.suscripcion_modulos ADD CONSTRAINT chk_restricciones_json CHECK (jsonb_typeof(restricciones) = 'object')");

        /* ============================================================ */
        /* 06. REGISTRO DE PAGOS                                         */
        /* ============================================================ */
        Schema::create("{$s}.pagos", function (Blueprint $table) use ($s) {
            $table->bigInteger('pago_id')->primary();
            $table->bigInteger('suscripcion_id');
            $table->decimal('monto', 12, 2);
            $table->char('moneda', 3)->default('BOB');
            $table->string('estado', 20)->default('pendiente');
            $table->string('metodo_pago', 50)->nullable();
            $table->string('referencia_externa', 150)->nullable();
            /* ADICIÃ“N al DDL del dueÃ±o: ruta del comprobante subido. */
            $table->string('comprobante', 255)->nullable();
            $table->timestampTz('fecha_pago', 0)->nullable();
            $table->timestampTz('created_at', 0)->useCurrent();
            $table->timestampTz('updated_at', 0)->useCurrent();

            $table->foreign('suscripcion_id')->references('suscripcion_id')->on("{$s}.suscripciones")->restrictOnDelete();
        });

        DB::statement(
            "ALTER TABLE {$s}.pagos ADD CONSTRAINT chk_pagos_estado
             CHECK (estado IN ('pendiente','aprobado','rechazado','anulado','reembolsado'))"
        );
        DB::statement("ALTER TABLE {$s}.pagos ADD CONSTRAINT chk_pagos_monto_positivo CHECK (monto > 0)");
        DB::statement("ALTER TABLE {$s}.pagos ADD CONSTRAINT chk_fecha_pago CHECK (estado <> 'aprobado' OR fecha_pago IS NOT NULL)");

        /* ============================================================ */
        /* 07. TRANSACCIONES DE PASARELA DE PAGOS                        */
        /* ============================================================ */
        Schema::create("{$s}.transacciones_pasarela", function (Blueprint $table) use ($s) {
            $table->bigInteger('transaccion_id')->primary();
            $table->bigInteger('pago_id');
            $table->string('proveedor', 80);
            $table->string('identificador_evento', 150)->nullable();
            $table->string('tipo_evento', 80)->nullable();
            $table->string('estado', 30);
            $table->jsonb('respuesta')->nullable();
            $table->timestampTz('fecha_recepcion', 0)->useCurrent();

            $table->foreign('pago_id')->references('pago_id')->on("{$s}.pagos")->restrictOnDelete();
            $table->unique(['proveedor', 'identificador_evento'], 'uq_evento_pasarela');
        });

        /* ============================================================ */
        /* 08. HISTORIAL DE SUSCRIPCIONES                                */
        /* ============================================================ */
        Schema::create("{$s}.historial_suscripciones", function (Blueprint $table) use ($s) {
            $table->bigInteger('historial_id')->primary();
            $table->bigInteger('suscripcion_id');
            $table->string('evento', 60);
            $table->text('descripcion')->nullable();
            $table->string('estado_anterior', 25)->nullable();
            $table->string('estado_nuevo', 25)->nullable();
            $table->jsonb('detalles')->nullable();
            $table->timestampTz('fecha_evento', 0)->useCurrent();

            $table->foreign('suscripcion_id')->references('suscripcion_id')->on("{$s}.suscripciones")->restrictOnDelete();
        });

        /* ============================================================ */
        /* IDENTIDADES: GENERATED ALWAYS AS IDENTITY (DDL del dueño).    */
        /* Laravel 13 no aplica generatedAlwaysAsIdentity() sobre        */
        /* bigInteger primary; se declaran con SQL explícito.            */
        /* ============================================================ */
        DB::statement("ALTER TABLE {$s}.modulo_suscripciones ALTER COLUMN modulo_id ADD GENERATED ALWAYS AS IDENTITY");
        DB::statement("ALTER TABLE {$s}.planes ALTER COLUMN plan_id ADD GENERATED ALWAYS AS IDENTITY");
        DB::statement("ALTER TABLE {$s}.suscripciones ALTER COLUMN suscripcion_id ADD GENERATED ALWAYS AS IDENTITY");
        DB::statement("ALTER TABLE {$s}.pagos ALTER COLUMN pago_id ADD GENERATED ALWAYS AS IDENTITY");
        DB::statement("ALTER TABLE {$s}.transacciones_pasarela ALTER COLUMN transaccion_id ADD GENERATED ALWAYS AS IDENTITY");
        DB::statement("ALTER TABLE {$s}.historial_suscripciones ALTER COLUMN historial_id ADD GENERATED ALWAYS AS IDENTITY");

        /* ============================================================ */
        /* 09. INDICES                                                   */
        /* ============================================================ */
        DB::statement("CREATE INDEX IF NOT EXISTS idx_suscripciones_empresa ON {$s}.suscripciones(empresa_id)");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_suscripciones_plan ON {$s}.suscripciones(plan_id)");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_suscripciones_estado ON {$s}.suscripciones(estado)");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_suscripciones_vencimiento ON {$s}.suscripciones(fecha_vencimiento)");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_pagos_suscripcion ON {$s}.pagos(suscripcion_id)");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_pagos_estado ON {$s}.pagos(estado)");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_pagos_fecha ON {$s}.pagos(fecha_pago)");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_transacciones_pago ON {$s}.transacciones_pasarela(pago_id)");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_historial_suscripcion ON {$s}.historial_suscripciones(suscripcion_id)");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_historial_fecha ON {$s}.historial_suscripciones(fecha_evento)");
    }

    public function down(): void
    {
        $s = EsquemaVisualGas::activo();

        Schema::dropIfExists("{$s}.historial_suscripciones");
        Schema::dropIfExists("{$s}.transacciones_pasarela");
        Schema::dropIfExists("{$s}.pagos");
        Schema::dropIfExists("{$s}.suscripcion_modulos");
        Schema::dropIfExists("{$s}.suscripciones");
        Schema::dropIfExists("{$s}.plan_modulos");
        Schema::dropIfExists("{$s}.planes");
        Schema::dropIfExists("{$s}.modulo_suscripciones");
    }
};

