<?php

use App\Support\Schema as EsquemaVisualGas;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Módulo Supervisor:
 * - Crea el módulo "empresa" (información empresarial autorizada).
 * - Asigna al rol SUPERVISOR los módulos que necesita su menú de 7 apartados.
 */
return new class extends Migration
{
    public function up(): void
    {
        $s = EsquemaVisualGas::activo();
        $ahora = now();

        $empresaId = DB::table("{$s}.modulos")->where('codigo', 'empresa')->value('id');
        $empresaModuloId = $empresaId ?: DB::table("{$s}.modulos")->insertGetId([
            'codigo' => 'empresa',
            'nombre' => 'Empresa',
            'descripcion' => 'Información empresarial autorizada.',
            'estado' => 'ACTIVO',
            'creado_en' => $ahora,
            'actualizado_en' => $ahora,
        ]);

        $supervisorId = DB::table("{$s}.roles")->where('codigo', 'SUPERVISOR')->value('id');
        if (! $supervisorId) {
            return;
        }

        $codigos = [
            'usuarios_activos',
            'reportes',
            'reportes_contables',
            'descarga_reportes',
            'consulta_actividades',
            'log',
            'estadisticas',
            'modulos_habilitados',
            'suscripcion',
            'creacion_roles',
            'consulta_ventas',
            'consulta_cobros',
            'empresa',
        ];

        $ids = DB::table("{$s}.modulos")->whereIn('codigo', $codigos)->pluck('id')->push($empresaModuloId)->unique();

        foreach ($ids as $moduloId) {
            $existe = DB::table("{$s}.rol_modulos")
                ->where('rol_id', $supervisorId)
                ->where('modulo_id', $moduloId)
                ->exists();
            if (! $existe) {
                DB::table("{$s}.rol_modulos")->insert([
                    'rol_id' => $supervisorId,
                    'modulo_id' => $moduloId,
                    'creado_en' => $ahora,
                ]);
            }
        }
    }

    public function down(): void
    {
        $s = EsquemaVisualGas::activo();

        $supervisorId = DB::table("{$s}.roles")->where('codigo', 'SUPERVISOR')->value('id');
        $moduloId = DB::table("{$s}.modulos")->where('codigo', 'empresa')->value('id');

        if ($supervisorId && $moduloId) {
            DB::table("{$s}.rol_modulos")
                ->where('rol_id', $supervisorId)
                ->where('modulo_id', $moduloId)
                ->delete();
        }
        if ($moduloId) {
            DB::table("{$s}.modulos")->where('id', $moduloId)->delete();
        }
    }
};
