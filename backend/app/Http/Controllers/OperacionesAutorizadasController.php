<?php

namespace App\Http\Controllers;

use App\Support\Alcance;
use App\Support\Schema;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

/**
 * Módulo `registro_operaciones_autorizadas`.
 *
 * Registro auditable de operaciones que fueron autorizadas por un
 * responsable (referencia, descripción, monto y quién autorizó).
 */
class OperacionesAutorizadasController extends Controller
{
    public function listar(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $empresaId = Alcance::principal($request->attributes->get('visualgas_usuario'));

        $validado = Validator::make($request->query(), [
            'desde' => ['nullable', 'date'],
            'hasta' => ['nullable', 'date'],
            'busqueda' => ['nullable', 'string', 'max:80'],
        ])->validated();

        $consulta = DB::table("{$s}.operaciones_autorizadas as oa")
            ->leftJoin("{$s}.moneda as m", 'm.id', '=', 'oa.moneda')
            ->where('oa.empresa_id', $empresaId);

        if (! empty($validado['desde'])) {
            $consulta->whereDate('oa.fecha', '>=', $validado['desde']);
        }
        if (! empty($validado['hasta'])) {
            $consulta->whereDate('oa.fecha', '<=', $validado['hasta']);
        }
        if (! empty($validado['busqueda'])) {
            $aguja = '%'.trim($validado['busqueda']).'%';
            $consulta->where(function ($filtro) use ($aguja) {
                $filtro->where('oa.tipo_operacion', 'ilike', $aguja)
                    ->orWhere('oa.descripcion', 'ilike', $aguja)
                    ->orWhere('oa.referencia', 'ilike', $aguja)
                    ->orWhere('oa.autorizado_por', 'ilike', $aguja);
            });
        }

        $filas = $consulta
            ->orderByDesc('oa.fecha')
            ->orderByDesc('oa.id')
            ->limit(300)
            ->get([
                'oa.id', 'oa.fecha', 'oa.tipo_operacion', 'oa.referencia', 'oa.descripcion',
                'oa.monto', 'oa.moneda', 'm.descripcion AS moneda_descripcion', 'oa.autorizado_por',
            ]);

        $totalBob = 0.0;
        $totalUsd = 0.0;
        foreach ($filas as $fila) {
            if ($fila->monto === null) {
                continue;
            }
            if ((int) $fila->moneda === 2) {
                $totalUsd += (float) $fila->monto;
            } else {
                $totalBob += (float) $fila->monto;
            }
        }

        return response()->json([
            'total' => $filas->count(),
            'resumen' => [
                'total_bob' => round($totalBob, 2),
                'total_usd' => round($totalUsd, 2),
            ],
            'operaciones' => $filas->map(static fn ($f) => [
                'id' => (int) $f->id,
                'fecha' => (string) $f->fecha,
                'tipo_operacion' => (string) $f->tipo_operacion,
                'referencia' => $f->referencia,
                'descripcion' => (string) $f->descripcion,
                'monto' => $f->monto === null ? null : round((float) $f->monto, 2),
                'moneda' => $f->moneda === null ? null : (int) $f->moneda,
                'moneda_descripcion' => $f->moneda_descripcion,
                'autorizado_por' => (string) $f->autorizado_por,
            ])->all(),
        ]);
    }

    public function crear(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $usuario = $request->attributes->get('visualgas_usuario');
        $empresaId = Alcance::principal($usuario);

        $validado = Validator::make($request->all(), [
            'fecha' => ['required', 'date'],
            'tipo_operacion' => ['required', 'string', 'max:60'],
            'referencia' => ['nullable', 'string', 'max:40'],
            'descripcion' => ['required', 'string', 'max:200'],
            'monto' => ['nullable', 'numeric', 'gt:0'],
            'moneda' => ['nullable', 'integer', 'in:1,2'],
            'autorizado_por' => ['required', 'string', 'max:120'],
        ])->validated();

        $moneda = isset($validado['moneda']) ? (int) $validado['moneda'] : null;
        $monto = isset($validado['monto']) ? round((float) $validado['monto'], 2) : null;

        if ($monto !== null && $moneda === null) {
            $moneda = 1;
        }
        if ($moneda !== null) {
            $monedaExiste = DB::table("{$s}.moneda")->where('id', $moneda)->exists();
            abort_unless($monedaExiste, 422, 'La moneda indicada no existe.');
        }

        $id = DB::table("{$s}.operaciones_autorizadas")->insertGetId([
            'empresa_id' => $empresaId,
            'fecha' => $validado['fecha'],
            'tipo_operacion' => trim($validado['tipo_operacion']),
            'referencia' => isset($validado['referencia']) ? trim((string) $validado['referencia']) : null,
            'descripcion' => trim($validado['descripcion']),
            'monto' => $monto,
            'moneda' => $moneda,
            'autorizado_por' => trim($validado['autorizado_por']),
            'usuario_id' => (int) $usuario->id,
        ], 'id');

        return response()->json([
            'message' => 'Operación autorizada registrada correctamente.',
            'operacion_id' => (int) $id,
        ], 201);
    }
}
