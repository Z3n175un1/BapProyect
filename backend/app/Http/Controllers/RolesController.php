<?php

namespace App\Http\Controllers;

use App\Support\Schema;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

/**
 * Módulo `creacion_roles` — creación y administración de roles.
 *
 * Un rol se define por: codigo, nombre, descripcion y dos matrices:
 *  - rol_modulos   (qué módulos ve el rol)
 *  - rol_permisos  (qué permisos finos tiene dentro de cada módulo)
 *
 * Reglas de protección:
 *  - El rol Administrador (es_administrador = true) no se edita ni elimina:
 *    es el super usuario del sistema.
 *  - Un rol con usuarios asignados no se elimina (409).
 */
class RolesController extends Controller
{
    /* ===================================================================== */
    /* GET /api/roles — listado + catálogos de módulos y permisos             */
    /* ===================================================================== */
    public function listar(): JsonResponse
    {
        $roles = DB::table(Schema::t('roles').' as r')
            ->leftJoin(Schema::t('usuario_roles').' as ur', 'ur.rol_id', '=', 'r.id')
            ->groupBy('r.id')
            ->orderBy('r.id')
            ->get([
                'r.id', 'r.codigo', 'r.nombre', 'r.descripcion', 'r.es_administrador',
                DB::raw('COUNT(ur.usuario_id) AS usuarios_count'),
            ])->all();

        $matrizModulos = DB::table(Schema::t('rol_modulos'))
            ->get(['rol_id', 'modulo_id'])->all();
        $matrizPermisos = DB::table(Schema::t('rol_permisos'))
            ->get(['rol_id', 'permiso_id'])->all();

        $modulosPorRol = [];
        foreach ($matrizModulos as $fila) {
            $modulosPorRol[(int) $fila->rol_id][] = (int) $fila->modulo_id;
        }
        $permisosPorRol = [];
        foreach ($matrizPermisos as $fila) {
            $permisosPorRol[(int) $fila->rol_id][] = (int) $fila->permiso_id;
        }

        $modulos = DB::table(Schema::t('modulos'))
            ->where('estado', 'ACTIVO')
            ->orderBy('id')->get(['id', 'codigo', 'nombre', 'estado'])->all();

        $permisos = DB::table(Schema::t('permisos').' as p')
            ->join(Schema::t('modulos').' as m', 'm.id', '=', 'p.modulo_id')
            ->orderBy('m.id')->orderBy('p.id')
            ->get([
                'p.id', 'p.codigo', 'p.nombre', 'p.descripcion',
                'p.modulo_id', 'm.nombre AS modulo_nombre',
            ])->all();

        return response()->json([
            'roles' => array_map(static fn (object $r) => [
                'id' => (int) $r->id,
                'codigo' => (string) $r->codigo,
                'nombre' => (string) $r->nombre,
                'descripcion' => (string) $r->descripcion,
                'es_administrador' => (bool) $r->es_administrador,
                'usuarios_count' => (int) $r->usuarios_count,
                'modulos' => $modulosPorRol[(int) $r->id] ?? [],
                'permisos' => $permisosPorRol[(int) $r->id] ?? [],
            ], $roles),
            'modulos' => array_map(static fn (object $m) => [
                'id' => (int) $m->id,
                'codigo' => (string) $m->codigo,
                'nombre' => (string) $m->nombre,
                'estado' => (string) $m->estado,
            ], $modulos),
            'permisos' => array_map(static fn (object $p) => [
                'id' => (int) $p->id,
                'codigo' => (string) $p->codigo,
                'nombre' => (string) $p->nombre,
                'descripcion' => $p->descripcion,
                'modulo_id' => (int) $p->modulo_id,
                'modulo_nombre' => (string) $p->modulo_nombre,
            ], $permisos),
        ]);
    }

    /* ===================================================================== */
    /* POST /api/roles — crear rol con módulos y permisos                     */
    /* ===================================================================== */
    public function crear(Request $request): JsonResponse
    {
        $datos = $this->validar($request, null);

        $id = DB::transaction(function () use ($datos) {
            $id = DB::table(Schema::t('roles'))->insertGetId([
                'codigo' => $datos['codigo'],
                'nombre' => $datos['nombre'],
                'descripcion' => $datos['descripcion'],
                'es_administrador' => false,
            ], 'id');

            $this->sincronizarMatrices((int) $id, $datos['modulos'], $datos['permisos']);

            return $id;
        });

        return response()->json([
            'message' => 'Rol creado correctamente.',
            'rol_id' => (int) $id,
        ], 201);
    }

    /* ===================================================================== */
    /* PUT /api/roles/{id} — editar rol (no administradores)                  */
    /* ===================================================================== */
    public function editar(Request $request, int $id): JsonResponse
    {
        $rol = DB::table(Schema::t('roles'))->where('id', $id)->first();

        if ($rol === null) {
            return response()->json(['message' => 'Rol no encontrado.'], 404);
        }
        if ((bool) $rol->es_administrador) {
            return response()->json([
                'message' => 'El rol Administrador no se puede editar.',
            ], 403);
        }

        $datos = $this->validar($request, $id);

        DB::transaction(function () use ($id, $datos) {
            DB::table(Schema::t('roles'))->where('id', $id)->update([
                'codigo' => $datos['codigo'],
                'nombre' => $datos['nombre'],
                'descripcion' => $datos['descripcion'],
                'actualizado_en' => now(),
            ]);

            /* La matriz se reconstruye completa (idempotente). */
            DB::table(Schema::t('rol_modulos'))->where('rol_id', $id)->delete();
            DB::table(Schema::t('rol_permisos'))->where('rol_id', $id)->delete();
            $this->sincronizarMatrices($id, $datos['modulos'], $datos['permisos']);
        });

        return response()->json(['message' => 'Rol actualizado correctamente.']);
    }

    /* ===================================================================== */
    /* DELETE /api/roles/{id} — solo si no tiene usuarios asignados           */
    /* ===================================================================== */
    public function eliminar(int $id): JsonResponse
    {
        $rol = DB::table(Schema::t('roles'))->where('id', $id)->first();

        if ($rol === null) {
            return response()->json(['message' => 'Rol no encontrado.'], 404);
        }
        if ((bool) $rol->es_administrador) {
            return response()->json([
                'message' => 'El rol Administrador no se puede eliminar.',
            ], 403);
        }

        $conUsuarios = DB::table(Schema::t('usuario_roles'))
            ->where('rol_id', $id)->exists();

        if ($conUsuarios) {
            return response()->json([
                'message' => 'El rol tiene usuarios asignados: primero reasígnalos o elimínalos.',
            ], 409);
        }

        /* rol_modulos y rol_permisos caen en cascada. */
        DB::table(Schema::t('roles'))->where('id', $id)->delete();

        return response()->json(['message' => 'Rol eliminado correctamente.']);
    }

    /* ===================================================================== */
    /* Utilidades                                                            */
    /* ===================================================================== */
    private function validar(Request $request, ?int $idExcluido): array
    {
        $validado = Validator::make($request->all(), [
            'codigo' => ['required', 'string', 'max:20', 'regex:/^[A-Z0-9_]+$/'],
            'nombre' => ['required', 'string', 'max:40'],
            'descripcion' => ['required', 'string', 'max:255'],
            'modulos' => ['present', 'array'],
            'modulos.*' => ['integer'],
            'permisos' => ['present', 'array'],
            'permisos.*' => ['integer'],
        ])->validated();

        /* Unicidad de codigo (excluyendo el propio rol al editar). */
        $consulta = DB::table(Schema::t('roles'))->where('codigo', $validado['codigo']);
        if ($idExcluido !== null) {
            $consulta->where('id', '!=', $idExcluido);
        }
        abort_if($consulta->exists(), 409, 'Ya existe un rol con ese código.');

        /* Los ids de módulos y permisos deben existir. */
        $idsModulos = array_values(array_unique(array_map('intval', $validado['modulos'])));
        $idsPermisos = array_values(array_unique(array_map('intval', $validado['permisos'])));

        if ($idsModulos !== []) {
            $encontrados = DB::table(Schema::t('modulos'))
                ->whereIn('id', $idsModulos)->count();
            abort_unless($encontrados === count($idsModulos), 422, 'Algún módulo indicado no existe.');
        }
        if ($idsPermisos !== []) {
            $encontrados = DB::table(Schema::t('permisos'))
                ->whereIn('id', $idsPermisos)->count();
            abort_unless($encontrados === count($idsPermisos), 422, 'Algún permiso indicado no existe.');
        }

        $validado['modulos'] = $idsModulos;
        $validado['permisos'] = $idsPermisos;

        return $validado;
    }

    private function sincronizarMatrices(int $rolId, array $modulos, array $permisos): void
    {
        $ahora = now();
        if ($modulos !== []) {
            DB::table(Schema::t('rol_modulos'))->insert(array_map(
                static fn (int $moduloId) => ['rol_id' => $rolId, 'modulo_id' => $moduloId, 'creado_en' => $ahora],
                $modulos
            ));
        }
        if ($permisos !== []) {
            DB::table(Schema::t('rol_permisos'))->insert(array_map(
                static fn (int $permisoId) => ['rol_id' => $rolId, 'permiso_id' => $permisoId, 'creado_en' => $ahora],
                $permisos
            ));
        }
    }
}
