<?php

use App\Support\Schema as EsquemaVisualGas;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * FASE 3 — Matriz funcional objetivo del dueño (14/11).
 *
 * 1. Rol GERENTE pasa a ser AUXILIAR (0 usuarios asignados: seguro).
 * 2. Catálogo de módulos: se retiran empresas_sucursales y administracion_usuarios;
 *    auditoría pasa a llamarse log; contabilidad muestra "Información contable";
 *    se crean los módulos nuevos por rol (todos EN_DESARROLLO); inventario se
 *    conserva para uso futuro.
 * 3. La matriz rol_modulos se reconstruye EXACTAMENTE según el listado del
 *    dueño (los dashboards NO son módulos: la vista se adapta por rol).
 */
return new class extends Migration
{
    public function up(): void
    {
        $s = EsquemaVisualGas::activo();
        $ahora = now();

        /* ============================================================ */
        /* 1. Rol GERENTE -> AUXILIAR                                    */
        /* ============================================================ */
        DB::table("{$s}.roles")->where('codigo', 'GERENTE')->update([
            'codigo' => 'AUXILIAR',
            'actualizado_en' => $ahora,
        ]);

        /* ============================================================ */
        /* 2. Módulos: renombres, bajas y altas                          */
        /* ============================================================ */
        DB::table("{$s}.modulos")->where('codigo', 'auditoria')->update([
            'codigo' => 'log',
            'nombre' => 'Log',
            'actualizado_en' => $ahora,
        ]);

        DB::table("{$s}.modulos")->where('codigo', 'contabilidad')->update([
            'nombre' => 'Información contable',
            'actualizado_en' => $ahora,
        ]);

        DB::table("{$s}.rol_modulos")->whereIn('modulo_id', function ($q) use ($s) {
            $q->select('id')->from("{$s}.modulos")
                ->whereIn('codigo', ['empresas_sucursales', 'administracion_usuarios']);
        })->delete();

        DB::table("{$s}.modulos")
            ->whereIn('codigo', ['empresas_sucursales', 'administracion_usuarios'])
            ->delete();

        $nuevos = [
            ['codigo' => 'creacion_roles', 'nombre' => 'Creación de roles', 'roles' => [1]],
            ['codigo' => 'libro_contable', 'nombre' => 'Libro contable', 'roles' => [3]],
            ['codigo' => 'plan_cuentas', 'nombre' => 'Plan de cuentas', 'roles' => [3]],
            ['codigo' => 'periodos_contables', 'nombre' => 'Periodos contables', 'roles' => [3]],
            ['codigo' => 'reportes_contables', 'nombre' => 'Reportes contables', 'roles' => [3]],
            ['codigo' => 'descarga_reportes', 'nombre' => 'Descarga de reportes', 'roles' => [3]],
            ['codigo' => 'graficos_estadisticos', 'nombre' => 'Gráficos estadísticos', 'roles' => [3]],
            ['codigo' => 'registro_ingresos', 'nombre' => 'Registro de ingresos', 'roles' => [2]],
            ['codigo' => 'registro_egresos', 'nombre' => 'Registro de egresos', 'roles' => [2]],
            ['codigo' => 'gestion_clientes', 'nombre' => 'Gestión de clientes', 'roles' => [2, 4]],
            ['codigo' => 'gestion_ventas', 'nombre' => 'Gestión de ventas', 'roles' => [2]],
            ['codigo' => 'gestion_cobros', 'nombre' => 'Gestión de cobros', 'roles' => [2]],
            ['codigo' => 'consulta_actividades', 'nombre' => 'Consulta de actividades', 'roles' => [2]],
            ['codigo' => 'consulta_informacion', 'nombre' => 'Consulta de información', 'roles' => [4]],
            ['codigo' => 'registro_operaciones_autorizadas', 'nombre' => 'Registro de operaciones autorizadas', 'roles' => [4]],
            ['codigo' => 'consulta_ventas', 'nombre' => 'Consulta de ventas', 'roles' => [4]],
            ['codigo' => 'consulta_cobros', 'nombre' => 'Consulta de cobros', 'roles' => [4]],
            ['codigo' => 'consulta_comprobantes', 'nombre' => 'Consulta de comprobantes', 'roles' => [4]],
        ];

        foreach ($nuevos as $modulo) {
            $moduloId = DB::table("{$s}.modulos")->insertGetId([
                'codigo' => $modulo['codigo'],
                'nombre' => $modulo['nombre'],
                'estado' => 'EN_DESARROLLO',
                'creado_en' => $ahora,
                'actualizado_en' => $ahora,
            ]);
            foreach ($modulo['roles'] as $rolId) {
                DB::table("{$s}.rol_modulos")->insert([
                    'rol_id' => $rolId,
                    'modulo_id' => $moduloId,
                    'creado_en' => $ahora,
                ]);
            }
        }

        /* ============================================================ */
        /* 3. Matriz rol_modulos reconstruida según el listado           */
        /* ============================================================ */
        DB::table("{$s}.rol_modulos")->delete();

        $matrix = [
            1 => [ /* ADMINISTRADOR */
                'usuarios_activos', 'ganancias_del_dia', 'modulos_habilitados',
                'respaldos', 'creacion_roles', 'estadisticas', 'reportes',
                'log', 'asistente', 'inventario',
            ],
            2 => [ /* OPERADOR */
                'registro_ingresos', 'registro_egresos', 'gestion_clientes',
                'gestion_ventas', 'gestion_cobros', 'consulta_actividades', 'inventario',
            ],
            3 => [ /* CONTADOR */
                'contabilidad', 'comprobantes', 'libro_contable', 'plan_cuentas',
                'periodos_contables', 'reportes_contables', 'graficos_estadisticos',
                'descarga_reportes',
            ],
            4 => [ /* AUXILIAR */
                'consulta_informacion', 'gestion_clientes',
                'registro_operaciones_autorizadas', 'consulta_ventas',
                'consulta_cobros', 'consulta_comprobantes',
            ],
        ];

        foreach ($matrix as $rolId => $codigos) {
            $moduloIds = DB::table("{$s}.modulos")->whereIn('codigo', $codigos)->pluck('id');
            foreach ($moduloIds as $moduloId) {
                DB::table("{$s}.rol_modulos")->insert([
                    'rol_id' => $rolId,
                    'modulo_id' => $moduloId,
                    'creado_en' => $ahora,
                ]);
            }
        }
    }

    public function down(): void
    {
        /* Los cambios de catálogo/matríz no tienen reversión automática
         * (decisión de catálogo del dueño, no cambio de estructura). */
    }
};
