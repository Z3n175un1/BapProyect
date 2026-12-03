<?php

use App\Support\Schema as EsquemaVisualGas;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * Rol AUXILIAR: apoyo comercial y de caja.
 *
 * Módulos: reportes, cuentas por cobrar, cuentas por pagar, ventas, compras,
 * caja (ingresos/egresos/cajas y bancos), clientes, proveedores, comprobantes
 * y documentos (consulta de ventas/comprobantes).
 *
 * Idempotente: usa upsert sobre claves de negocio (codigo / correo).
 */
return new class extends Migration
{
    private array $modulosAuxiliar = [
        'reportes',
        'gestion_cobros',
        'cuentas_por_pagar',
        'gestion_ventas',
        'compras',
        'registro_ingresos',
        'registro_egresos',
        'cajas_bancos',
        'gestion_clientes',
        'proveedores',
        'comprobantes',
        'consulta_ventas',
        'consulta_comprobantes',
    ];

    public function up(): void
    {
        $s = EsquemaVisualGas::activo();
        $ahora = now();

        DB::table("{$s}.roles")->updateOrInsert(
            ['codigo' => 'AUXILIAR'],
            [
                'nombre' => 'Auxiliar',
                'descripcion' => 'Apoya las operaciones comerciales y de caja: ventas, compras, cuentas por cobrar/pagar, clientes, proveedores, comprobantes y reportes.',
                'es_administrador' => false,
                'actualizado_en' => $ahora,
            ],
        );

        $rolId = DB::table("{$s}.roles")->where('codigo', 'AUXILIAR')->value('id');
        $modulos = DB::table("{$s}.modulos")->whereIn('codigo', $this->modulosAuxiliar)->pluck('id');

        DB::table("{$s}.rol_modulos")
            ->where('rol_id', $rolId)
            ->whereNotIn('modulo_id', $modulos->all())
            ->delete();

        foreach ($modulos as $moduloId) {
            DB::table("{$s}.rol_modulos")->updateOrInsert(
                ['rol_id' => $rolId, 'modulo_id' => $moduloId],
                ['creado_en' => $ahora],
            );
        }

        $empresaId = DB::table("{$s}.empresas")->orderBy('id')->value('id');

        DB::table("{$s}.usuarios")->updateOrInsert(
            ['correo' => 'auxiliar@bap.com.bo'],
            [
                'nombre_completo' => 'Auxiliar BAP',
                'contrasena_hash' => Hash::make('Auxiliar123!'),
                'activo' => true,
                'requiere_cambio_contrasena' => false,
                'intentos_fallidos' => 0,
                'actualizado_en' => $ahora,
            ],
        );

        $usuarioId = DB::table("{$s}.usuarios")->where('correo', 'auxiliar@bap.com.bo')->value('id');

        DB::table("{$s}.usuario_roles")->updateOrInsert(
            ['usuario_id' => $usuarioId, 'rol_id' => $rolId],
            ['asignado_por' => 1, 'actualizado_en' => $ahora],
        );

        if ($empresaId) {
            DB::table("{$s}.usuario_empresa")->updateOrInsert(
                ['usuario_id' => $usuarioId, 'empresa_id' => $empresaId],
                ['principal' => true, 'activo' => true],
            );
        }
    }

    public function down(): void
    {
        $s = EsquemaVisualGas::activo();

        $rolId = DB::table("{$s}.roles")->where('codigo', 'AUXILIAR')->value('id');
        $usuarioId = DB::table("{$s}.usuarios")->where('correo', 'auxiliar@bap.com.bo')->value('id');

        if ($rolId) {
            DB::table("{$s}.rol_modulos")->where('rol_id', $rolId)->delete();
        }

        if ($usuarioId) {
            DB::table("{$s}.usuario_roles")->where('usuario_id', $usuarioId)->delete();
            DB::table("{$s}.usuario_empresa")->where('usuario_id', $usuarioId)->delete();
            DB::table("{$s}.usuarios")->where('id', $usuarioId)->delete();
        }

        DB::table("{$s}.roles")->where('codigo', 'AUXILIAR')->delete();
    }
};
