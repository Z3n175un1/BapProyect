<?php

use App\Support\Schema as EsquemaVisualGas;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;

/**
 * CxC (cartera / cuentas por cobrar) — DDL definido por el dueño (16/11).
 *
 * Implementa EXACTAMENTE el DDL del dueño: moneda, tipo_documento,
 * tipo_movimiento, codigo_movimiento, tipo_cliente, servicios, cliente,
 * documento_venta, transacciones, usuarios_pago + sus inserciones
 * obligatorias de catálogos (ids fijos).
 *
 * Adaptaciones obligadas por la BD real:
 *  - Las tablas se crean en el esquema que resuelve Schema::t() (DB_SCHEMA):
 *    `test` en desarrollo, `global` en producción.
 *  - Se retira la familia anterior en plural (monedas, tipos_documento,
 *    tipos_movimiento, codigos_movimiento, tipo_clientes, servicios,
 *    documentos_venta, transacciones, usuarios_pagos, clientes): era un
 *    intento previo de este mismo DDL, SIN datos reales (solo catálogos
 *    sembrados que las inserciones obligatorias recrean idénticas).
 *    Decisión del dueño: dropear y usar este DDL singular exacto.
 *  - ENUM('MENSUAL','ANUAL') de MySQL → CHECK constraint en PostgreSQL.
 *  - AUTO_INCREMENT de MySQL → GENERATED ALWAYS AS IDENTITY (solo en las
 *    3 tablas de datos: documento_venta, transacciones, usuarios_pago).
 *    Los catálogos quedan con INT PK simple (ids fijos del dueño, como el
 *    DDL los declara).
 *  - documento_venta gana `cliente_id` (NOT NULL, FK → cliente): adición
 *    acordada con el dueño para saber qué cliente debe cada documento.
 */
return new class extends Migration
{
    public function up(): void
    {
        $s = EsquemaVisualGas::activo();

        /* ============================================================ */
        /* 0. FAMILIA ANTERIOR (plural): intento previo sin datos reales */
        /*    Decisión del dueño (16/11): dropearla y usar este DDL.     */
        /* ============================================================ */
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

        /* ============================================================ */
        /* 1. MONEDA                                                     */
        /* ============================================================ */
        Schema::create("{$s}.moneda", function (Blueprint $table) {
            $table->integer('id')->primary();
            $table->string('descripcion', 10);
        });

        DB::table("{$s}.moneda")->insert([
            ['id' => 1, 'descripcion' => 'BOB'],
            ['id' => 2, 'descripcion' => 'USD'],
        ]);

        /* ============================================================ */
        /* 2. TIPO DE DOCUMENTO                                          */
        /* ============================================================ */
        Schema::create("{$s}.tipo_documento", function (Blueprint $table) {
            $table->integer('id')->primary();
            $table->string('descripcion', 25);
        });

        DB::table("{$s}.tipo_documento")->insert([
            ['id' => 1, 'descripcion' => 'NIT'],
            ['id' => 2, 'descripcion' => 'CI'],
            ['id' => 3, 'descripcion' => 'CARNET EXTRANJERO'],
        ]);

        /* ============================================================ */
        /* 3. TIPO DE MOVIMIENTO                                         */
        /* ADICION al DDL: descripcion VARCHAR(40). El DDL decía 30 pero */
        /* las inserciones obligatorias del propio dueño miden 32 ('AJUSTE */
        /* USD (POSITIVO O NEGATIVO)'), truncaban con error 22001.       */
        /* ============================================================ */
        Schema::create("{$s}.tipo_movimiento", function (Blueprint $table) {
            $table->integer('id')->primary();
            $table->string('descripcion', 40);
        });

        DB::table("{$s}.tipo_movimiento")->insert([
            ['id' => 1, 'descripcion' => 'SUMA / DEBE'],
            ['id' => 2, 'descripcion' => 'RESTA / HABER'],
            ['id' => 3, 'descripcion' => 'AJUSTE USD (POSITIVO O NEGATIVO)'],
            ['id' => 4, 'descripcion' => 'AJUSTE BOB (POSITIVO O NEGATIVO)'],
        ]);

        /* ============================================================ */
        /* 4. CODIGO DE MOVIMIENTO                                       */
        /* ============================================================ */
        Schema::create("{$s}.codigo_movimiento", function (Blueprint $table) {
            $table->integer('id')->primary();
            $table->string('codigo', 2);
            $table->string('descripcion', 30);
        });

        DB::table("{$s}.codigo_movimiento")->insert([
            ['id' => 1, 'codigo' => 'FA', 'descripcion' => 'FACTURA'],
            ['id' => 2, 'codigo' => 'ND', 'descripcion' => 'NOTA DE DEBITO'],
        ]);

        /* ============================================================ */
        /* 5. TIPO DE CLIENTE                                            */
        /* ============================================================ */
        Schema::create("{$s}.tipo_cliente", function (Blueprint $table) use ($s) {
            $table->integer('id')->primary();
            $table->string('descripcion', 30);
            $table->integer('moneda');
            $table->string('cuenta_contable', 20)->nullable();
            $table->string('cta_cbte_anticipos', 20)->nullable();

            $table->foreign('moneda')->references('id')->on("{$s}.moneda")->restrictOnDelete();
        });

        /* ============================================================ */
        /* 6. SERVICIOS                                                  */
        /* ============================================================ */
        Schema::create("{$s}.servicios", function (Blueprint $table) use ($s) {
            $table->integer('id')->primary();
            $table->string('descripcion', 30);
            $table->decimal('valor_bob', 8, 2)->nullable();
            $table->decimal('valor_usd', 8, 2)->nullable();
            $table->integer('moneda')->nullable();
            $table->string('cuenta_contable', 20)->nullable();

            $table->foreign('moneda')->references('id')->on("{$s}.moneda")->restrictOnDelete();
        });

        /* ============================================================ */
        /* 7. CLIENTE                                                    */
        /* ============================================================ */
        Schema::create("{$s}.cliente", function (Blueprint $table) use ($s) {
            $table->integer('id')->primary();
            $table->string('razon_social', 50);
            $table->integer('tipo_documento');
            $table->string('numero_documento', 12)->nullable();
            $table->integer('tipo_cliente');
            $table->string('direccion', 50)->nullable();
            $table->string('email', 80)->nullable();
            $table->string('telefono1', 12)->nullable();
            $table->string('telefono2', 12)->nullable();

            $table->foreign('tipo_documento')->references('id')->on("{$s}.tipo_documento")->restrictOnDelete();
            $table->foreign('tipo_cliente')->references('id')->on("{$s}.tipo_cliente")->restrictOnDelete();
        });

        /* ============================================================ */
        /* 8. DOCUMENTO DE VENTA                                         */
        /* ============================================================ */
        Schema::create("{$s}.documento_venta", function (Blueprint $table) use ($s) {
            $table->bigInteger('id')->primary();
            $table->bigInteger('cliente_id');
            $table->integer('codigo_movimiento');
            $table->date('fecha_movimiento');
            $table->string('numero_documento', 20)->nullable();
            $table->decimal('monto_bob', 12, 2)->nullable();
            $table->decimal('monto_usd', 12, 2)->nullable();
            $table->integer('moneda_documento');

            $table->foreign('cliente_id')->references('id')->on("{$s}.cliente")->restrictOnDelete();
            $table->foreign('codigo_movimiento')->references('id')->on("{$s}.codigo_movimiento")->restrictOnDelete();
            $table->foreign('moneda_documento')->references('id')->on("{$s}.moneda")->restrictOnDelete();
        });

        /* ADICIÓN acordada con el dueño: unicidad tipo + número de documento
           del cliente (la familia anterior la tenía como uk_clientes_documento). */
        DB::statement(
            "ALTER TABLE {$s}.cliente ADD CONSTRAINT uk_cliente_documento UNIQUE (tipo_documento, numero_documento)"
        );

        /* ============================================================ */
        /* 9. TRANSACCIONES (cobros / pagos de cada documento)           */
        /* ============================================================ */
        Schema::create("{$s}.transacciones", function (Blueprint $table) use ($s) {
            $table->bigInteger('id')->primary();
            $table->bigInteger('id_documento_venta');
            $table->integer('tipo_movimiento');
            $table->decimal('monto_bob', 12, 2)->nullable();
            $table->decimal('monto_usd', 12, 2)->nullable();
            $table->date('fecha_movimiento');
            $table->string('numero_documento_pago', 20)->nullable();

            $table->foreign('id_documento_venta')->references('id')->on("{$s}.documento_venta")->restrictOnDelete();
            $table->foreign('tipo_movimiento')->references('id')->on("{$s}.tipo_movimiento")->restrictOnDelete();
        });

        /* ============================================================ */
        /* 10. USUARIOS_PAGO (pagos de suscripción de usuarios)          */
        /* ============================================================ */
        Schema::create("{$s}.usuarios_pago", function (Blueprint $table) {
            $table->bigInteger('id')->primary();
            $table->bigInteger('id_usuario');
            $table->date('fecha_pago');
            $table->date('fecha_vencimiento');
            $table->string('transaccion_medio', 50)->nullable();
            $table->string('plan', 10);
        });

        DB::statement("ALTER TABLE {$s}.usuarios_pago ADD CONSTRAINT chk_usuarios_pago_plan CHECK (plan IN ('MENSUAL','ANUAL'))");

        /* ============================================================ */
        /* IDENTIDADES: AUTO_INCREMENT del DDL → GENERATED ALWAYS        */
        /* (Laravel 13 no aplica generatedAlwaysAsIdentity(); igual que  */
        /* en FASE 4, se declara con SQL explícito).                     */
        /* ============================================================ */
        DB::statement("ALTER TABLE {$s}.documento_venta ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY");
        DB::statement("ALTER TABLE {$s}.transacciones ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY");
        DB::statement("ALTER TABLE {$s}.usuarios_pago ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY");

        /* ============================================================ */
        /* INDICES                                                       */
        /* ============================================================ */
        DB::statement("CREATE INDEX IF NOT EXISTS idx_documento_venta_cliente ON {$s}.documento_venta(cliente_id)");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_documento_venta_fecha ON {$s}.documento_venta(fecha_movimiento)");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_documento_venta_codigo ON {$s}.documento_venta(codigo_movimiento)");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_transacciones_documento ON {$s}.transacciones(id_documento_venta)");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_transacciones_fecha ON {$s}.transacciones(fecha_movimiento)");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_usuarios_pago_usuario ON {$s}.usuarios_pago(id_usuario)");
    }

    public function down(): void
    {
        $s = EsquemaVisualGas::activo();

        Schema::dropIfExists("{$s}.usuarios_pago");
        Schema::dropIfExists("{$s}.transacciones");
        Schema::dropIfExists("{$s}.documento_venta");
        Schema::dropIfExists("{$s}.cliente");
        Schema::dropIfExists("{$s}.servicios");
        Schema::dropIfExists("{$s}.tipo_cliente");
        Schema::dropIfExists("{$s}.codigo_movimiento");
        Schema::dropIfExists("{$s}.tipo_movimiento");
        Schema::dropIfExists("{$s}.tipo_documento");
        Schema::dropIfExists("{$s}.moneda");
    }
};
