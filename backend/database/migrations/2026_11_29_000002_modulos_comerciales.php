<?php

use App\Support\Schema as EsquemaVisualGas;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Módulos comerciales del Contador:
 * Proveedores, Compras, Cuentas por pagar y Cajas/Bancos.
 */
return new class extends Migration
{
    public function up(): void
    {
        $s = EsquemaVisualGas::activo();
        $ahora = now();

        Schema::create("{$s}.proveedores", function (Blueprint $table) use ($s) {
            $table->id();
            $table->unsignedBigInteger('empresa_id');
            $table->string('razon_social', 160);
            $table->string('nit', 30)->nullable();
            $table->string('telefono', 20)->nullable();
            $table->string('email', 120)->nullable();
            $table->string('direccion', 255)->nullable();
            $table->boolean('activo')->default(true);
            $table->timestampTz('creado_en', 0)->useCurrent();
            $table->timestampTz('actualizado_en', 0)->useCurrent();
            $table->foreign('empresa_id')->references('id')->on("{$s}.empresas")->cascadeOnDelete();
            $table->index(['empresa_id', 'activo'], 'idx_proveedores_empresa');
        });

        Schema::create("{$s}.compras", function (Blueprint $table) use ($s) {
            $table->id();
            $table->unsignedBigInteger('empresa_id');
            $table->unsignedBigInteger('proveedor_id');
            $table->date('fecha');
            $table->string('numero_documento', 40)->nullable();
            $table->string('tipo', 20)->default('COMPRA');
            $table->decimal('monto_bob', 14, 2)->nullable();
            $table->decimal('monto_usd', 14, 2)->nullable();
            $table->smallInteger('moneda')->default(1);
            $table->string('estado', 12)->default('PENDIENTE');
            $table->string('observaciones', 255)->nullable();
            $table->timestampTz('creado_en', 0)->useCurrent();
            $table->timestampTz('actualizado_en', 0)->useCurrent();
            $table->foreign('empresa_id')->references('id')->on("{$s}.empresas")->cascadeOnDelete();
            $table->foreign('proveedor_id')->references('id')->on("{$s}.proveedores")->restrictOnDelete();
            $table->index(['empresa_id', 'fecha'], 'idx_compras_empresa');
        });

        Schema::create("{$s}.cuentas_por_pagar", function (Blueprint $table) use ($s) {
            $table->id();
            $table->unsignedBigInteger('empresa_id');
            $table->unsignedBigInteger('proveedor_id');
            $table->unsignedBigInteger('compra_id')->nullable();
            $table->date('fecha');
            $table->date('fecha_vencimiento')->nullable();
            $table->string('numero_documento', 40)->nullable();
            $table->decimal('monto_bob', 14, 2)->nullable();
            $table->decimal('monto_usd', 14, 2)->nullable();
            $table->smallInteger('moneda')->default(1);
            $table->string('estado', 12)->default('PENDIENTE');
            $table->string('observaciones', 255)->nullable();
            $table->timestampTz('creado_en', 0)->useCurrent();
            $table->timestampTz('actualizado_en', 0)->useCurrent();
            $table->foreign('empresa_id')->references('id')->on("{$s}.empresas")->cascadeOnDelete();
            $table->foreign('proveedor_id')->references('id')->on("{$s}.proveedores")->restrictOnDelete();
            $table->foreign('compra_id')->references('id')->on("{$s}.compras")->nullOnDelete();
            $table->index(['empresa_id', 'estado'], 'idx_cxp_empresa');
        });

        Schema::create("{$s}.pagos_cuentas_por_pagar", function (Blueprint $table) use ($s) {
            $table->id();
            $table->unsignedBigInteger('empresa_id');
            $table->unsignedBigInteger('cxp_id');
            $table->date('fecha');
            $table->decimal('monto', 14, 2);
            $table->smallInteger('moneda')->default(1);
            $table->string('numero_documento_pago', 40)->nullable();
            $table->string('observaciones', 255)->nullable();
            $table->timestampTz('creado_en', 0)->useCurrent();
            $table->foreign('empresa_id')->references('id')->on("{$s}.empresas")->cascadeOnDelete();
            $table->foreign('cxp_id')->references('id')->on("{$s}.cuentas_por_pagar")->cascadeOnDelete();
            $table->index(['empresa_id', 'cxp_id'], 'idx_pagos_cxp');
        });

        Schema::create("{$s}.cajas_bancos", function (Blueprint $table) use ($s) {
            $table->id();
            $table->unsignedBigInteger('empresa_id');
            $table->string('nombre', 80);
            $table->string('tipo', 10)->default('CAJA');
            $table->smallInteger('moneda')->default(1);
            $table->string('banco', 80)->nullable();
            $table->string('numero_cuenta', 40)->nullable();
            $table->decimal('saldo_inicial', 14, 2)->default(0);
            $table->boolean('activo')->default(true);
            $table->timestampTz('creado_en', 0)->useCurrent();
            $table->timestampTz('actualizado_en', 0)->useCurrent();
            $table->foreign('empresa_id')->references('id')->on("{$s}.empresas")->cascadeOnDelete();
            $table->index(['empresa_id', 'activo'], 'idx_cajas_bancos_empresa');
        });

        Schema::create("{$s}.movimientos_cajas_bancos", function (Blueprint $table) use ($s) {
            $table->id();
            $table->unsignedBigInteger('empresa_id');
            $table->unsignedBigInteger('caja_id');
            $table->string('tipo', 10);
            $table->date('fecha');
            $table->decimal('monto', 14, 2);
            $table->string('concepto', 160);
            $table->string('referencia', 60)->nullable();
            $table->timestampTz('creado_en', 0)->useCurrent();
            $table->foreign('empresa_id')->references('id')->on("{$s}.empresas")->cascadeOnDelete();
            $table->foreign('caja_id')->references('id')->on("{$s}.cajas_bancos")->cascadeOnDelete();
            $table->index(['empresa_id', 'caja_id', 'fecha'], 'idx_mov_cajas_fecha');
        });

        $modulos = [
            ['codigo' => 'cuentas_por_pagar', 'nombre' => 'Cuentas por pagar', 'descripcion' => 'Deudas con proveedores, vencimientos y pagos.'],
            ['codigo' => 'compras', 'nombre' => 'Compras', 'descripcion' => 'Registro de compras y servicios de proveedores.'],
            ['codigo' => 'proveedores', 'nombre' => 'Proveedores', 'descripcion' => 'Catálogo de proveedores de la empresa.'],
            ['codigo' => 'cajas_bancos', 'nombre' => 'Cajas y bancos', 'descripcion' => 'Cajas y cuentas bancarias con sus movimientos.'],
        ];

        $contadorId = DB::table("{$s}.roles")->where('codigo', 'CONTADOR')->value('id');

        foreach ($modulos as $modulo) {
            $existe = DB::table("{$s}.modulos")->where('codigo', $modulo['codigo'])->value('id');
            $moduloId = $existe ?: DB::table("{$s}.modulos")->insertGetId([
                'codigo' => $modulo['codigo'],
                'nombre' => $modulo['nombre'],
                'descripcion' => $modulo['descripcion'],
                'estado' => 'ACTIVO',
                'creado_en' => $ahora,
                'actualizado_en' => $ahora,
            ]);

            if ($contadorId && ! DB::table("{$s}.rol_modulos")
                ->where('rol_id', $contadorId)->where('modulo_id', $moduloId)->exists()) {
                DB::table("{$s}.rol_modulos")->insert([
                    'rol_id' => $contadorId,
                    'modulo_id' => $moduloId,
                    'creado_en' => $ahora,
                ]);
            }
        }

        /* El contador también consulta ventas, clientes e inventario. */
        $compartidos = ['gestion_ventas', 'gestion_clientes', 'inventario'];
        $ids = DB::table("{$s}.modulos")->whereIn('codigo', $compartidos)->pluck('id');
        foreach ($ids as $moduloId) {
            if ($contadorId && ! DB::table("{$s}.rol_modulos")
                ->where('rol_id', $contadorId)->where('modulo_id', $moduloId)->exists()) {
                DB::table("{$s}.rol_modulos")->insert([
                    'rol_id' => $contadorId,
                    'modulo_id' => $moduloId,
                    'creado_en' => $ahora,
                ]);
            }
        }
    }

    public function down(): void
    {
        $s = EsquemaVisualGas::activo();

        Schema::dropIfExists("{$s}.movimientos_cajas_bancos");
        Schema::dropIfExists("{$s}.cajas_bancos");
        Schema::dropIfExists("{$s}.pagos_cuentas_por_pagar");
        Schema::dropIfExists("{$s}.cuentas_por_pagar");
        Schema::dropIfExists("{$s}.compras");
        Schema::dropIfExists("{$s}.proveedores");

        $ids = DB::table("{$s}.modulos")
            ->whereIn('codigo', ['cuentas_por_pagar', 'compras', 'proveedores', 'cajas_bancos'])
            ->pluck('id');
        DB::table("{$s}.rol_modulos")->whereIn('modulo_id', $ids)->delete();
        DB::table("{$s}.modulos")->whereIn('id', $ids)->delete();
    }
};
