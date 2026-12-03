<?php

use App\Support\Schema as EsquemaVisualGas;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * FASE 3 · CONTABILIDAD — Cuentas por cobrar (BAP SRL).
 *
 * Crea en el esquema activo (DB_SCHEMA del .env; test para la BD de pruebas):
 *   - Catálogos: monedas, tipos_documento, tipos_movimiento, codigos_movimiento
 *   - Maestros: tipo_clientes, servicios, clientes
 *   - Movimiento: documentos_venta, transacciones, usuarios_pagos
 * con sus semillas obligatorias (especificación del dueño).
 */
return new class extends Migration
{
    public function up(): void
    {
        $s = EsquemaVisualGas::activo();

        /* ============================================================ */
        /* CatÃ¡logos                                                     */
        /* ============================================================ */
        Schema::create("{$s}.monedas", function (Blueprint $table) {
            $table->smallInteger('id')->primary();
            $table->string('descripcion', 10)->unique();
            $table->timestampTz('creado_en', 0)->useCurrent();
            $table->timestampTz('actualizado_en', 0)->useCurrent()->nullable();
        });

        Schema::create("{$s}.tipos_documento", function (Blueprint $table) {
            $table->smallInteger('id')->primary();
            $table->string('descripcion', 25)->unique();
            $table->timestampTz('creado_en', 0)->useCurrent();
            $table->timestampTz('actualizado_en', 0)->useCurrent()->nullable();
        });

        Schema::create("{$s}.tipos_movimiento", function (Blueprint $table) {
            $table->smallInteger('id')->primary();
            /* 40: las semillas 'AJUSTE ... (POSITIVO O NEGATIVO)' miden 32. */
            $table->string('descripcion', 40)->unique();
            $table->timestampTz('creado_en', 0)->useCurrent();
            $table->timestampTz('actualizado_en', 0)->useCurrent()->nullable();
        });

        Schema::create("{$s}.codigos_movimiento", function (Blueprint $table) {
            $table->smallInteger('id')->primary();
            $table->char('codigo', 2)->unique();
            $table->string('descripcion', 30);
            $table->timestampTz('creado_en', 0)->useCurrent();
            $table->timestampTz('actualizado_en', 0)->useCurrent()->nullable();
        });

        /* ============================================================ */
        /* Maestros                                                      */
        /* ============================================================ */
        Schema::create("{$s}.tipo_clientes", function (Blueprint $table) use ($s) {
            $table->smallInteger('id')->primary();
            $table->string('descripcion', 30)->unique();
            $table->smallInteger('moneda_id');
            $table->string('cuenta_contable', 20);
            $table->string('cta_cbte_anticipos', 20);
            $table->timestampTz('creado_en', 0)->useCurrent();
            $table->timestampTz('actualizado_en', 0)->useCurrent()->nullable();
            $table->foreign('moneda_id')->references('id')->on("{$s}.monedas")->restrictOnDelete();
        });

        Schema::create("{$s}.servicios", function (Blueprint $table) use ($s) {
            $table->smallInteger('id')->primary();
            $table->string('descripcion', 30)->unique();
            $table->decimal('valor_bob', 8, 2)->default(0);
            $table->decimal('valor_usd', 8, 2)->default(0);
            $table->smallInteger('moneda_id');
            $table->string('cuenta_contable', 20);
            $table->timestampTz('creado_en', 0)->useCurrent();
            $table->timestampTz('actualizado_en', 0)->useCurrent()->nullable();
            $table->foreign('moneda_id')->references('id')->on("{$s}.monedas")->restrictOnDelete();
        });

        Schema::create("{$s}.clientes", function (Blueprint $table) use ($s) {
            $table->integer('id')->primary();
            $table->string('razon_social', 50);
            $table->smallInteger('tipo_documento_id');
            $table->string('numero_documento', 12);
            $table->smallInteger('tipo_cliente_id');
            $table->string('direccion', 50)->nullable();
            $table->string('email', 80)->nullable();
            $table->string('telefono_1', 12)->nullable();
            $table->string('telefono_2', 12)->nullable();
            $table->timestampTz('creado_en', 0)->useCurrent();
            $table->timestampTz('actualizado_en', 0)->useCurrent()->nullable();
            $table->unique(['tipo_documento_id', 'numero_documento'], 'uk_clientes_documento');
            $table->foreign('tipo_documento_id')->references('id')->on("{$s}.tipos_documento")->restrictOnDelete();
            $table->foreign('tipo_cliente_id')->references('id')->on("{$s}.tipo_clientes")->restrictOnDelete();
        });

        /* ============================================================ */
        /* Movimiento                                                    */
        /* ============================================================ */
        Schema::create("{$s}.documentos_venta", function (Blueprint $table) use ($s) {
            $table->id();
            $table->smallInteger('codigo_movimiento_id');
            $table->integer('cliente_id');
            $table->date('fecha_movimiento');
            $table->string('numero_documento', 20);
            $table->decimal('monto_bob', 12, 2)->default(0);
            $table->decimal('monto_usd', 12, 2)->default(0);
            $table->smallInteger('moneda_id');
            $table->timestampTz('creado_en', 0)->useCurrent();
            $table->timestampTz('actualizado_en', 0)->useCurrent()->nullable();
            $table->unique('numero_documento', 'uk_documentos_venta_numero');
            $table->foreign('codigo_movimiento_id')->references('id')->on("{$s}.codigos_movimiento")->restrictOnDelete();
            $table->foreign('cliente_id')->references('id')->on("{$s}.clientes")->restrictOnDelete();
            $table->foreign('moneda_id')->references('id')->on("{$s}.monedas")->restrictOnDelete();
        });

        Schema::create("{$s}.transacciones", function (Blueprint $table) use ($s) {
            $table->id();
            $table->unsignedBigInteger('documento_venta_id');
            $table->smallInteger('tipo_movimiento_id');
            $table->decimal('monto_bob', 12, 2)->default(0);
            $table->decimal('monto_usd', 12, 2)->default(0);
            $table->date('fecha_movimiento');
            $table->string('numero_documento_pago', 20)->nullable();
            $table->timestampTz('creado_en', 0)->useCurrent();
            $table->timestampTz('actualizado_en', 0)->useCurrent()->nullable();
            $table->foreign('documento_venta_id')->references('id')->on("{$s}.documentos_venta")->restrictOnDelete();
            $table->foreign('tipo_movimiento_id')->references('id')->on("{$s}.tipos_movimiento")->restrictOnDelete();
        });

        Schema::create("{$s}.usuarios_pagos", function (Blueprint $table) use ($s) {
            $table->id();
            $table->unsignedBigInteger('usuario_id');
            $table->date('fecha_pago');
            $table->date('fecha_vencimiento');
            $table->string('transaccion_medio', 30)->nullable();
            $table->string('plan', 10)->default('MENSUAL');
            $table->timestampTz('creado_en', 0)->useCurrent();
            $table->timestampTz('actualizado_en', 0)->useCurrent()->nullable();
            $table->foreign('usuario_id')->references('id')->on("{$s}.usuarios")->restrictOnDelete();
        });

        /* CHECK del plan (Blueprint no soporta CHECK nativamente). */
        DB::statement(
            'ALTER TABLE '.EsquemaVisualGas::t('usuarios_pagos')
            ." ADD CONSTRAINT chk_usuarios_pagos_plan CHECK (plan IN ('MENSUAL', 'ANUAL'))"
        );

        /* ============================================================ */
        /* Semillas obligatorias                                         */
        /* ============================================================ */
        $st = now();

        DB::table("{$s}.monedas")->insert([
            ['id' => 1, 'descripcion' => 'BOB', 'creado_en' => $st, 'actualizado_en' => $st],
            ['id' => 2, 'descripcion' => 'USD', 'creado_en' => $st, 'actualizado_en' => $st],
        ]);

        DB::table("{$s}.tipos_documento")->insert([
            ['id' => 1, 'descripcion' => 'NIT', 'creado_en' => $st, 'actualizado_en' => $st],
            ['id' => 2, 'descripcion' => 'CI', 'creado_en' => $st, 'actualizado_en' => $st],
            ['id' => 3, 'descripcion' => 'CARNET EXTRANJERO', 'creado_en' => $st, 'actualizado_en' => $st],
        ]);

        DB::table("{$s}.tipos_movimiento")->insert([
            ['id' => 1, 'descripcion' => 'SUMA / DEBE', 'creado_en' => $st, 'actualizado_en' => $st],
            ['id' => 2, 'descripcion' => 'RESTA / HABER', 'creado_en' => $st, 'actualizado_en' => $st],
            ['id' => 3, 'descripcion' => 'AJUSTE USD (POSITIVO O NEGATIVO)', 'creado_en' => $st, 'actualizado_en' => $st],
            ['id' => 4, 'descripcion' => 'AJUSTE BOB (POSITIVO O NEGATIVO)', 'creado_en' => $st, 'actualizado_en' => $st],
        ]);

        DB::table("{$s}.codigos_movimiento")->insert([
            ['id' => 1, 'codigo' => 'FA', 'descripcion' => 'FACTURA', 'creado_en' => $st, 'actualizado_en' => $st],
            ['id' => 2, 'codigo' => 'ND', 'descripcion' => 'NOTA DE DEBITO', 'creado_en' => $st, 'actualizado_en' => $st],
        ]);
    }

    public function down(): void
    {
        $s = EsquemaVisualGas::activo();
        Schema::dropIfExists("{$s}.usuarios_pagos");
        Schema::dropIfExists("{$s}.transacciones");
        Schema::dropIfExists("{$s}.documentos_venta");
        Schema::dropIfExists("{$s}.clientes");
        Schema::dropIfExists("{$s}.servicios");
        Schema::dropIfExists("{$s}.tipo_clientes");
        Schema::dropIfExists("{$s}.codigos_movimiento");
        Schema::dropIfExists("{$s}.tipos_movimiento");
        Schema::dropIfExists("{$s}.tipos_documento");
        Schema::dropIfExists("{$s}.monedas");
    }
};
