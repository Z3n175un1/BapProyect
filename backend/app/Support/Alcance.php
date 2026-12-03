<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/**
 * Alcance multiempresa del usuario autenticado (regla A07).
 *
 * La autorización de módulos la aplica el middleware; este helper sólo
 * resuelve QUÉ empresas puede consultar/escribir el usuario.
 */
class Alcance
{
    /** Empresas activas del usuario autenticado. */
    public static function empresas(object $usuario): array
    {
        $s = Schema::activo();

        return DB::table("{$s}.usuario_empresa")
            ->where('usuario_id', $usuario->id)
            ->where('activo', true)
            ->orderByDesc('principal')
            ->orderBy('empresa_id')
            ->pluck('empresa_id')
            ->map(static fn ($id) => (int) $id)
            ->all();
    }

    /** Empresa principal (para escrituras). */
    public static function principal(object $usuario): int
    {
        $s = Schema::activo();

        $id = DB::table("{$s}.usuario_empresa")
            ->where('usuario_id', $usuario->id)
            ->where('activo', true)
            ->orderByDesc('principal')
            ->orderBy('empresa_id')
            ->value('empresa_id');

        if ($id === null) {
            abort(422, 'El usuario no tiene una empresa activa asignada.');
        }

        return (int) $id;
    }

    /** Usuarios activos de las empresas indicadas. */
    public static function usuariosDeEmpresas(array $empresaIds): array
    {
        if ($empresaIds === []) {
            return [];
        }

        $s = Schema::activo();

        return DB::table("{$s}.usuario_empresa")
            ->whereIn('empresa_id', $empresaIds)
            ->where('activo', true)
            ->pluck('usuario_id')
            ->map(static fn ($id) => (int) $id)
            ->unique()
            ->values()
            ->all();
    }
}
