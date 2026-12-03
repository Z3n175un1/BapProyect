<?php

use App\Support\Schema as EsquemaVisualGas;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * CxC — adición acordada con el dueño (16/11): fecha de vencimiento de los
 * documentos de venta para poder calcular la cartera VENCIDA (el DDL original
 * solo trae fecha_movimiento, con el que solo se puede mostrar antigüedad).
 */
return new class extends Migration
{
    public function up(): void
    {
        $s = EsquemaVisualGas::activo();

        DB::statement(
            "ALTER TABLE {$s}.documento_venta ADD COLUMN IF NOT EXISTS fecha_vencimiento DATE NULL"
        );
        DB::statement(
            "CREATE INDEX IF NOT EXISTS idx_documento_venta_vencimiento
             ON {$s}.documento_venta(fecha_vencimiento)
             WHERE fecha_vencimiento IS NOT NULL"
        );

        /* Demo: el documento F-0001 queda vencido desde el 05/11 para que la
           vista muestre el estado VENCIDO en la prueba. */
        DB::table("{$s}.documento_venta")
            ->where('numero_documento', 'F-0001')
            ->whereNull('fecha_vencimiento')
            ->update(['fecha_vencimiento' => '2026-11-05']);
    }

    public function down(): void
    {
        $s = EsquemaVisualGas::activo();

        DB::statement("DROP INDEX IF EXISTS {$s}.idx_documento_venta_vencimiento");
        DB::statement("ALTER TABLE {$s}.documento_venta DROP COLUMN IF EXISTS fecha_vencimiento");
    }
};
