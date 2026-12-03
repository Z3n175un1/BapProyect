<?php

use App\Support\Schema as EsquemaVisualGas;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Seeds de tipo_cliente acordados con el dueño (16/11).
 *
 * El DDL de CxC no traía inserciones para tipo_cliente y cliente exige
 * ese FK: sin semilla el módulo de gestión de clientes no puede dar de
 * alta. Se registran los dos tipos básicos en BOB (ids fijos); las
 * cuentas contables quedan NULL hasta que el dueño las defina.
 */
return new class extends Migration
{
    public function up(): void
    {
        $s = EsquemaVisualGas::activo();

        DB::table("{$s}.tipo_cliente")->insert([
            ['id' => 1, 'descripcion' => 'CLIENTE DE CREDITO', 'moneda' => 1, 'cuenta_contable' => null, 'cta_cbte_anticipos' => null],
            ['id' => 2, 'descripcion' => 'CLIENTE AL CONTADO', 'moneda' => 1, 'cuenta_contable' => null, 'cta_cbte_anticipos' => null],
        ]);
    }

    public function down(): void
    {
        $s = EsquemaVisualGas::activo();

        DB::table("{$s}.tipo_cliente")->whereIn('id', [1, 2])->delete();
    }
};
