<?php

use App\Support\Schema as EsquemaVisualGas;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Configuración contable por empresa: cuántos niveles tendrá la codificación
 * de cuentas para las NUEVAS cuentas (las existentes no se modifican).
 */
return new class extends Migration
{
    public function up(): void
    {
        $s = EsquemaVisualGas::activo();

        Schema::create("{$s}.configuracion_contable", function (Blueprint $table) use ($s) {
            $table->unsignedBigInteger('empresa_id')->primary();
            $table->smallInteger('niveles')->default(4);
            $table->string('patron', 40)->default('x-x-x-xxxx');
            $table->timestampTz('actualizado_en', 0)->useCurrent();
            $table->foreign('empresa_id')->references('id')->on("{$s}.empresas")->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        $s = EsquemaVisualGas::activo();
        Schema::dropIfExists("{$s}.configuracion_contable");
    }
};
