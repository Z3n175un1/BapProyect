<?php

use App\Support\Schema as EsquemaVisualGas;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * FASE 3 · Gestión de clientes — arranque del primer módulo real de
 * cuentas por cobrar.
 *
 * - Semilla de tipo de cliente id 1 (CLIENTE GENERAL) para poder operar el
 *   alta de clientes. Las cuentas contables son PROVISIONALES hasta que el
 *   dueño confirme el plan de cuentas definitivo.
 * - El módulo gestion_clientes pasa a ACTIVO (OPERADOR y AUXILIAR ya lo
 *   tienen en la matriz rol_modulos).
 */
return new class extends Migration
{
    public function up(): void
    {
        $s = EsquemaVisualGas::activo();
        $ahora = now();

        DB::table("{$s}.tipo_clientes")->insert([
            'id' => 1,
            'descripcion' => 'CLIENTE GENERAL',
            'moneda_id' => 1,
            'cuenta_contable' => '1.1.2.01',
            'cta_cbte_anticipos' => '1.1.2.02',
            'creado_en' => $ahora,
            'actualizado_en' => $ahora,
        ]);

        DB::table("{$s}.modulos")
            ->where('codigo', 'gestion_clientes')
            ->update([
                'estado' => 'ACTIVO',
                'actualizado_en' => $ahora,
            ]);
    }

    public function down(): void
    {
        /* Sin reversión: datos de operación, no estructura. */
    }
};
