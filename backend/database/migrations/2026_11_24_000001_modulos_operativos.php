<?php

use App\Support\Schema as EsquemaVisualGas;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;

/**
 * Módulos operativos pendientes (24/11):
 *  - registro_ingresos / registro_egresos → movimientos_caja
 *  - registro_operaciones_autorizadas      → operaciones_autorizadas
 *  - inventario                            → productos + movimientos_inventario
 *
 * Los módulos que ya tenían datos en el sistema (ventas, consultas,
 * estadísticas) NO crean tablas nuevas: reutilizan documento_venta,
 * transacciones, comprobantes y eventos_seguridad.
 */
return new class extends Migration
{
    public function up(): void
    {
        $s = EsquemaVisualGas::activo();

        /* ============================================================ */
        /* 1. CAJA: movimientos de ingreso / egreso                      */
        /* ============================================================ */
        Schema::create("{$s}.movimientos_caja", function (Blueprint $table) use ($s) {
            $table->bigInteger('id')->primary();
            $table->bigInteger('empresa_id');
            $table->string('tipo', 10);
            $table->date('fecha');
            $table->string('concepto', 120);
            $table->decimal('monto', 12, 2);
            $table->integer('moneda')->default(1);
            $table->string('referencia', 40)->nullable();
            $table->bigInteger('usuario_id')->nullable();
            $table->timestampTz('created_at')->useCurrent();

            $table->foreign('empresa_id')->references('id')->on("{$s}.empresas")->restrictOnDelete();
            $table->foreign('moneda')->references('id')->on("{$s}.moneda")->restrictOnDelete();
            $table->foreign('usuario_id')->references('id')->on("{$s}.usuarios")->nullOnDelete();
        });

        DB::statement("ALTER TABLE {$s}.movimientos_caja ADD CONSTRAINT chk_movimientos_caja_tipo CHECK (tipo IN ('INGRESO','EGRESO'))");
        DB::statement("ALTER TABLE {$s}.movimientos_caja ADD CONSTRAINT chk_movimientos_caja_monto CHECK (monto > 0)");
        DB::statement("ALTER TABLE {$s}.movimientos_caja ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_movimientos_caja_empresa_fecha ON {$s}.movimientos_caja(empresa_id, fecha)");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_movimientos_caja_tipo ON {$s}.movimientos_caja(tipo)");

        /* ============================================================ */
        /* 2. OPERACIONES AUTORIZADAS                                    */
        /* ============================================================ */
        Schema::create("{$s}.operaciones_autorizadas", function (Blueprint $table) use ($s) {
            $table->bigInteger('id')->primary();
            $table->bigInteger('empresa_id');
            $table->date('fecha');
            $table->string('tipo_operacion', 60);
            $table->string('referencia', 40)->nullable();
            $table->string('descripcion', 200);
            $table->decimal('monto', 12, 2)->nullable();
            $table->integer('moneda')->nullable();
            $table->string('autorizado_por', 120);
            $table->bigInteger('usuario_id')->nullable();
            $table->timestampTz('created_at')->useCurrent();

            $table->foreign('empresa_id')->references('id')->on("{$s}.empresas")->restrictOnDelete();
            $table->foreign('moneda')->references('id')->on("{$s}.moneda")->restrictOnDelete();
            $table->foreign('usuario_id')->references('id')->on("{$s}.usuarios")->nullOnDelete();
        });

        DB::statement("ALTER TABLE {$s}.operaciones_autorizadas ADD CONSTRAINT chk_operaciones_monto CHECK (monto IS NULL OR monto > 0)");
        DB::statement("ALTER TABLE {$s}.operaciones_autorizadas ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_operaciones_autorizadas_empresa_fecha ON {$s}.operaciones_autorizadas(empresa_id, fecha)");

        /* ============================================================ */
        /* 3. INVENTARIO: productos + movimientos                        */
        /* ============================================================ */
        Schema::create("{$s}.productos", function (Blueprint $table) use ($s) {
            $table->bigInteger('id')->primary();
            $table->bigInteger('empresa_id');
            $table->string('codigo', 20);
            $table->string('nombre', 80);
            $table->string('descripcion', 150)->nullable();
            $table->string('unidad', 15)->default('UNIDAD');
            $table->decimal('precio_compra', 12, 2)->nullable();
            $table->decimal('precio_venta', 12, 2)->nullable();
            $table->decimal('stock_minimo', 12, 2)->default(0);
            $table->boolean('activo')->default(true);
            $table->timestampTz('created_at')->useCurrent();
            $table->timestampTz('updated_at')->useCurrent();

            $table->foreign('empresa_id')->references('id')->on("{$s}.empresas")->restrictOnDelete();
        });

        DB::statement("ALTER TABLE {$s}.productos ADD CONSTRAINT uk_productos_empresa_codigo UNIQUE (empresa_id, codigo)");
        DB::statement("ALTER TABLE {$s}.productos ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_productos_empresa ON {$s}.productos(empresa_id)");

        Schema::create("{$s}.movimientos_inventario", function (Blueprint $table) use ($s) {
            $table->bigInteger('id')->primary();
            $table->bigInteger('empresa_id');
            $table->bigInteger('producto_id');
            $table->string('tipo', 10);
            $table->decimal('cantidad', 12, 2);
            $table->decimal('costo_unitario', 12, 2)->nullable();
            $table->string('motivo', 120)->nullable();
            $table->string('referencia', 40)->nullable();
            $table->date('fecha');
            $table->bigInteger('usuario_id')->nullable();
            $table->timestampTz('created_at')->useCurrent();

            $table->foreign('empresa_id')->references('id')->on("{$s}.empresas")->restrictOnDelete();
            $table->foreign('producto_id')->references('id')->on("{$s}.productos")->restrictOnDelete();
            $table->foreign('usuario_id')->references('id')->on("{$s}.usuarios")->nullOnDelete();
        });

        DB::statement("ALTER TABLE {$s}.movimientos_inventario ADD CONSTRAINT chk_movimientos_inventario_tipo CHECK (tipo IN ('ENTRADA','SALIDA','AJUSTE'))");
        DB::statement("ALTER TABLE {$s}.movimientos_inventario ADD CONSTRAINT chk_movimientos_inventario_cantidad CHECK (cantidad <> 0)");
        DB::statement("ALTER TABLE {$s}.movimientos_inventario ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_movimientos_inventario_producto ON {$s}.movimientos_inventario(producto_id)");
        DB::statement("CREATE INDEX IF NOT EXISTS idx_movimientos_inventario_empresa_fecha ON {$s}.movimientos_inventario(empresa_id, fecha)");

        /* ============================================================ */
        /* 4. Los módulos implementados pasan a ACTIVO                   */
        /*    (asistente 2028 queda EN_DESARROLLO a propósito).          */
        /* ============================================================ */
        DB::table("{$s}.modulos")->whereIn('codigo', [
            'estadisticas',
            'registro_ingresos',
            'registro_egresos',
            'gestion_ventas',
            'consulta_actividades',
            'consulta_informacion',
            'registro_operaciones_autorizadas',
            'consulta_ventas',
            'consulta_cobros',
            'consulta_comprobantes',
            'inventario',
        ])->update(['estado' => 'ACTIVO']);
    }

    public function down(): void
    {
        $s = EsquemaVisualGas::activo();

        Schema::dropIfExists("{$s}.movimientos_inventario");
        Schema::dropIfExists("{$s}.productos");
        Schema::dropIfExists("{$s}.operaciones_autorizadas");
        Schema::dropIfExists("{$s}.movimientos_caja");
    }
};
