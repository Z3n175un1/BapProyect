<?php

use App\Support\Schema as EsquemaVisualGas;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Módulo `reporte_global`: reporte operativo unificado para los roles
 * CONTADOR, AUXILIAR y OPERADOR.
 *
 * Sintetiza en un solo reporte filtrable las secciones de cuentas por pagar,
 * cuentas por cobrar, ventas, compras, cajas/bancos y contabilidad, con
 * descarga en PDF.
 *
 * Idempotente: updateOrInsert sobre el código del módulo.
 */
return new class extends Migration
{
    private array $roles = ['CONTADOR', 'AUXILIAR', 'OPERADOR'];

    public function up(): void
    {
        $s = EsquemaVisualGas::activo();
        $ahora = now();

        DB::table("{$s}.modulos")->updateOrInsert(
            ['codigo' => 'reporte_global'],
            [
                'nombre' => 'Reporte global',
                'descripcion' => 'Reporte operativo unificado: cuentas por pagar, cuentas por cobrar, ventas, compras, cajas y contabilidad.',
                'estado' => 'ACTIVO',
                'actualizado_en' => $ahora,
            ],
        );

        $moduloId = DB::table("{$s}.modulos")->where('codigo', 'reporte_global')->value('id');
        $roles = DB::table("{$s}.roles")->whereIn('codigo', $this->roles)->pluck('id');

        foreach ($roles as $rolId) {
            DB::table("{$s}.rol_modulos")->updateOrInsert(
                ['rol_id' => $rolId, 'modulo_id' => $moduloId],
                ['creado_en' => $ahora],
            );
        }
    }

    public function down(): void
    {
        $s = EsquemaVisualGas::activo();

        $moduloId = DB::table("{$s}.modulos")->where('codigo', 'reporte_global')->value('id');

        if ($moduloId) {
            DB::table("{$s}.rol_modulos")->where('modulo_id', $moduloId)->delete();
            DB::table("{$s}.modulos")->where('id', $moduloId)->delete();
        }
    }
};
