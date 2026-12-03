<?php

namespace App\Http\Controllers;

use App\Support\Alcance;
use App\Support\Schema;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

/**
 * Módulos `registro_ingresos` y `registro_egresos` — caja de la empresa.
 *
 * Ambos leen/escriben la misma tabla `movimientos_caja`; el tipo lo fija la
 * ruta (INGRESO / EGRESO) para que cada módulo sólo opere su naturaleza.
 */
class CajaController extends Controller
{
    public function ingresos(Request $request): JsonResponse
    {
        return $this->listar($request, 'INGRESO');
    }

    public function egresos(Request $request): JsonResponse
    {
        return $this->listar($request, 'EGRESO');
    }

    public function crearIngreso(Request $request): JsonResponse
    {
        return $this->crear($request, 'INGRESO');
    }

    public function crearEgreso(Request $request): JsonResponse
    {
        return $this->crear($request, 'EGRESO');
    }

    private function listar(Request $request, string $tipo): JsonResponse
    {
        $s = Schema::activo();
        $empresaId = Alcance::principal($request->attributes->get('visualgas_usuario'));

        $validado = Validator::make($request->query(), [
            'desde' => ['nullable', 'date'],
            'hasta' => ['nullable', 'date'],
            'busqueda' => ['nullable', 'string', 'max:80'],
        ])->validated();

        $consulta = DB::table("{$s}.movimientos_caja as mc")
            ->leftJoin("{$s}.usuarios as u", 'u.id', '=', 'mc.usuario_id')
            ->leftJoin("{$s}.moneda as m", 'm.id', '=', 'mc.moneda')
            ->where('mc.empresa_id', $empresaId)
            ->where('mc.tipo', $tipo);

        if (! empty($validado['desde'])) {
            $consulta->whereDate('mc.fecha', '>=', $validado['desde']);
        }
        if (! empty($validado['hasta'])) {
            $consulta->whereDate('mc.fecha', '<=', $validado['hasta']);
        }
        if (! empty($validado['busqueda'])) {
            $aguja = '%'.trim($validado['busqueda']).'%';
            $consulta->where(function ($filtro) use ($aguja) {
                $filtro->where('mc.concepto', 'ilike', $aguja)
                    ->orWhere('mc.referencia', 'ilike', $aguja);
            });
        }

        $filas = $consulta
            ->orderByDesc('mc.fecha')
            ->orderByDesc('mc.id')
            ->limit(300)
            ->get([
                'mc.id', 'mc.fecha', 'mc.concepto', 'mc.monto', 'mc.moneda',
                'm.descripcion AS moneda_descripcion', 'mc.referencia', 'u.nombre_completo',
            ]);

        $filtradoBob = 0.0;
        $filtradoUsd = 0.0;
        foreach ($filas as $fila) {
            if ((int) $fila->moneda === 2) {
                $filtradoUsd += (float) $fila->monto;
            } else {
                $filtradoBob += (float) $fila->monto;
            }
        }

        $saldos = DB::table("{$s}.movimientos_caja")
            ->where('empresa_id', $empresaId)
            ->selectRaw("sum(case when tipo = 'INGRESO' and moneda = 1 then monto else 0 end) AS ing_bob")
            ->selectRaw("sum(case when tipo = 'INGRESO' and moneda = 2 then monto else 0 end) AS ing_usd")
            ->selectRaw("sum(case when tipo = 'EGRESO' and moneda = 1 then monto else 0 end) AS egr_bob")
            ->selectRaw("sum(case when tipo = 'EGRESO' and moneda = 2 then monto else 0 end) AS egr_usd")
            ->first();

        $ingBob = (float) ($saldos->ing_bob ?? 0);
        $ingUsd = (float) ($saldos->ing_usd ?? 0);
        $egrBob = (float) ($saldos->egr_bob ?? 0);
        $egrUsd = (float) ($saldos->egr_usd ?? 0);

        return response()->json([
            'tipo' => $tipo,
            'total' => $filas->count(),
            'saldo' => [
                'ingresos_bob' => round($ingBob, 2),
                'ingresos_usd' => round($ingUsd, 2),
                'egresos_bob' => round($egrBob, 2),
                'egresos_usd' => round($egrUsd, 2),
                'saldo_bob' => round($ingBob - $egrBob, 2),
                'saldo_usd' => round($ingUsd - $egrUsd, 2),
            ],
            'filtrado' => [
                'total_bob' => round($filtradoBob, 2),
                'total_usd' => round($filtradoUsd, 2),
            ],
            'movimientos' => $filas->map(static fn ($f) => [
                'id' => (int) $f->id,
                'fecha' => (string) $f->fecha,
                'concepto' => (string) $f->concepto,
                'monto' => round((float) $f->monto, 2),
                'moneda' => (int) $f->moneda,
                'moneda_descripcion' => (string) $f->moneda_descripcion,
                'referencia' => $f->referencia,
                'usuario' => $f->nombre_completo,
            ])->all(),
        ]);
    }

    private function crear(Request $request, string $tipo): JsonResponse
    {
        $s = Schema::activo();
        $usuario = $request->attributes->get('visualgas_usuario');
        $empresaId = Alcance::principal($usuario);

        $validado = Validator::make($request->all(), [
            'fecha' => ['required', 'date'],
            'concepto' => ['required', 'string', 'max:120'],
            'monto' => ['required', 'numeric', 'gt:0'],
            'moneda' => ['required', 'integer', 'in:1,2'],
            'referencia' => ['nullable', 'string', 'max:40'],
        ])->validated();

        $monedaExiste = DB::table("{$s}.moneda")->where('id', $validado['moneda'])->exists();
        abort_unless($monedaExiste, 422, 'La moneda indicada no existe.');

        $id = DB::table("{$s}.movimientos_caja")->insertGetId([
            'empresa_id' => $empresaId,
            'tipo' => $tipo,
            'fecha' => $validado['fecha'],
            'concepto' => trim($validado['concepto']),
            'monto' => round((float) $validado['monto'], 2),
            'moneda' => (int) $validado['moneda'],
            'referencia' => isset($validado['referencia']) ? trim((string) $validado['referencia']) : null,
            'usuario_id' => (int) $usuario->id,
        ], 'id');

        return response()->json([
            'message' => $tipo === 'INGRESO'
                ? 'Ingreso registrado correctamente.'
                : 'Egreso registrado correctamente.',
            'movimiento_id' => (int) $id,
        ], 201);
    }
}
