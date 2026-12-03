<?php

namespace App\Http\Controllers;

use App\Support\Schema;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

/**
 * Información empresarial autorizada para el Supervisor.
 * Devuelve y actualiza los datos de la empresa principal del usuario.
 */
class EmpresaController extends Controller
{
    /** GET /empresa — datos de la empresa principal. */
    public function mostrar(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $empresaId = $this->empresaPrincipalId($request->attributes->get('visualgas_usuario'));

        if ($empresaId === 0) {
            return response()->json(['message' => 'No tienes una empresa asociada.'], 404);
        }

        $fila = DB::table("{$s}.empresas as e")
            ->leftJoin("{$s}.contacto as c", 'c.id', '=', 'e.contacto_id')
            ->leftJoin("{$s}.ubicacion as u", 'u.id', '=', 'e.ubicacion_id')
            ->where('e.id', $empresaId)
            ->first([
                'e.id', 'e.razon_social', 'e.nit', 'e.activo',
                'c.telefono', 'c.correo', 'c.direccion',
                'u.pais', 'u.departamento', 'u.ciudad', 'u.zona',
                'e.creado_en', 'e.actualizado_en',
            ]);

        if ($fila === null) {
            return response()->json(['message' => 'Empresa no encontrada.'], 404);
        }

        return response()->json([
            'empresa' => [
                'id' => (int) $fila->id,
                'razon_social' => (string) $fila->razon_social,
                'nit' => (string) $fila->nit,
                'activo' => (bool) $fila->activo,
                'telefono' => $fila->telefono,
                'correo' => $fila->correo,
                'direccion' => $fila->direccion,
                'pais' => $fila->pais,
                'departamento' => $fila->departamento,
                'ciudad' => $fila->ciudad,
                'zona' => $fila->zona,
                'creado_en' => $fila->creado_en,
                'actualizado_en' => $fila->actualizado_en,
            ],
        ]);
    }

    /** PUT /empresa — actualiza la información autorizada. */
    public function actualizar(Request $request): JsonResponse
    {
        $validado = Validator::make($request->all(), [
            'razon_social' => ['required', 'string', 'max:160'],
            'telefono' => ['nullable', 'string', 'max:20'],
            'correo' => ['nullable', 'email:rfc', 'max:120'],
            'direccion' => ['nullable', 'string', 'max:200'],
            'pais' => ['nullable', 'string', 'max:60'],
            'departamento' => ['nullable', 'string', 'max:80'],
            'ciudad' => ['nullable', 'string', 'max:80'],
            'zona' => ['nullable', 'string', 'max:120'],
        ])->validated();

        $s = Schema::activo();
        $usuario = $request->attributes->get('visualgas_usuario');
        $empresaId = $this->empresaPrincipalId($usuario);

        if ($empresaId === 0) {
            return response()->json(['message' => 'No tienes una empresa asociada.'], 404);
        }

        $empresa = DB::table("{$s}.empresas")->where('id', $empresaId)->first(['id', 'contacto_id', 'ubicacion_id']);
        if ($empresa === null) {
            return response()->json(['message' => 'Empresa no encontrada.'], 404);
        }

        $telefono = $this->limpiar($validado['telefono'] ?? null);
        $correo = $this->limpiar($validado['correo'] ?? null);
        $direccion = $this->limpiar($validado['direccion'] ?? null);

        if ($telefono === null && $correo === null && $direccion === null) {
            return response()->json(['message' => 'Indica al menos un dato de contacto (teléfono, correo o dirección).'], 422);
        }

        $pais = $this->limpiar($validado['pais'] ?? null);
        $departamento = $this->limpiar($validado['departamento'] ?? null);
        $ciudad = $this->limpiar($validado['ciudad'] ?? null);
        $zona = $this->limpiar($validado['zona'] ?? null);
        $tieneUbicacion = $pais !== null || $departamento !== null || $ciudad !== null || $zona !== null;

        if ($tieneUbicacion && ($pais === null || $ciudad === null)) {
            return response()->json(['message' => 'Para la ubicación debes indicar al menos país y ciudad.'], 422);
        }

        try {
            DB::transaction(function () use ($s, $empresa, $empresaId, $validado, $telefono, $correo, $direccion, $pais, $departamento, $ciudad, $zona, $tieneUbicacion) {
                $cambiosEmpresa = [
                    'razon_social' => trim((string) $validado['razon_social']),
                    'actualizado_en' => now(),
                ];

                /* Contacto */
                $contacto = [
                    'telefono' => $telefono,
                    'correo' => $correo,
                    'direccion' => $direccion,
                    'actualizado_en' => now(),
                ];
                if ($empresa->contacto_id === null) {
                    $contactoId = DB::table("{$s}.contacto")->insertGetId($contacto, 'id');
                    $cambiosEmpresa['contacto_id'] = $contactoId;
                } else {
                    DB::table("{$s}.contacto")->where('id', $empresa->contacto_id)->update($contacto);
                }

                /* Ubicación */
                if ($tieneUbicacion) {
                    $ubicacion = [
                        'pais' => $pais,
                        'departamento' => $departamento,
                        'ciudad' => $ciudad,
                        'zona' => $zona,
                        'actualizado_en' => now(),
                    ];
                    if ($empresa->ubicacion_id === null) {
                        $ubicacionId = DB::table("{$s}.ubicacion")->insertGetId($ubicacion, 'id');
                        $cambiosEmpresa['ubicacion_id'] = $ubicacionId;
                    } else {
                        DB::table("{$s}.ubicacion")->where('id', $empresa->ubicacion_id)->update($ubicacion);
                    }
                }

                DB::table("{$s}.empresas")->where('id', $empresaId)->update($cambiosEmpresa);
            }, 3);

            return response()->json(['message' => 'Información empresarial actualizada correctamente.']);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return response()->json(['message' => 'No se pudo actualizar la información de la empresa.'], 409);
        }
    }

    private function limpiar(?string $valor): ?string
    {
        if ($valor === null) {
            return null;
        }
        $texto = trim($valor);

        return $texto === '' ? null : $texto;
    }

    private function empresaPrincipalId(object $usuario): int
    {
        $s = Schema::activo();
        $id = DB::table("{$s}.usuario_empresa")
            ->where('usuario_id', $usuario->id)
            ->where('activo', true)
            ->orderByDesc('principal')
            ->orderBy('empresa_id')
            ->value('empresa_id');

        return (int) $id;
    }
}
