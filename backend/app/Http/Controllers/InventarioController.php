<?php

namespace App\Http\Controllers;

use App\Support\Alcance;
use App\Support\Schema;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

/**
 * Módulo `inventario` — productos, existencias y movimientos de la empresa.
 *
 * El stock se calcula desde movimientos_inventario:
 *   ENTRADA suma, SALIDA resta, AJUSTE suma (admite cantidad negativa).
 */
class InventarioController extends Controller
{
    public function listar(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $empresaId = Alcance::principal($request->attributes->get('visualgas_usuario'));
        $busqueda = trim((string) $request->query('busqueda', ''));

        $consulta = DB::table("{$s}.productos as p")
            ->where('p.empresa_id', $empresaId)
            ->select([
                'p.id', 'p.codigo', 'p.nombre', 'p.descripcion', 'p.unidad',
                'p.precio_compra', 'p.precio_venta', 'p.stock_minimo', 'p.activo',
            ])
            ->selectRaw(
                "(select coalesce(sum(case when mi.tipo = 'SALIDA' then -mi.cantidad else mi.cantidad end), 0)
                  from {$s}.movimientos_inventario mi where mi.producto_id = p.id) AS stock"
            )
            ->orderBy('p.nombre');

        if ($busqueda !== '') {
            $aguja = '%'.$busqueda.'%';
            $consulta->where(function ($filtro) use ($aguja) {
                $filtro->where('p.codigo', 'ilike', $aguja)
                    ->orWhere('p.nombre', 'ilike', $aguja)
                    ->orWhere('p.descripcion', 'ilike', $aguja);
            });
        }

        $filas = $consulta->limit(300)->get();

        $valor = 0.0;
        $stockTotal = 0.0;
        $bajos = 0;
        $productos = $filas->map(static function ($f) use (&$valor, &$stockTotal, &$bajos) {
            $stock = round((float) $f->stock, 2);
            $stockTotal += $stock;
            $valor += $stock * (float) ($f->precio_compra ?? 0);
            if ($stock <= (float) $f->stock_minimo) {
                $bajos++;
            }

            return [
                'id' => (int) $f->id,
                'codigo' => (string) $f->codigo,
                'nombre' => (string) $f->nombre,
                'descripcion' => $f->descripcion,
                'unidad' => (string) $f->unidad,
                'precio_compra' => $f->precio_compra === null ? null : (float) $f->precio_compra,
                'precio_venta' => $f->precio_venta === null ? null : (float) $f->precio_venta,
                'stock_minimo' => (float) $f->stock_minimo,
                'stock' => $stock,
                'activo' => (bool) $f->activo,
                'bajo_minimo' => $stock <= (float) $f->stock_minimo,
            ];
        })->all();

        return response()->json([
            'total' => count($productos),
            'resumen' => [
                'productos' => count($productos),
                'activos' => $filas->where('activo', true)->count(),
                'stock_total' => round($stockTotal, 2),
                'valor_compra' => round($valor, 2),
                'bajo_minimo' => $bajos,
            ],
            'productos' => $productos,
        ]);
    }

    public function movimientos(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $empresaId = Alcance::principal($request->attributes->get('visualgas_usuario'));

        $validado = Validator::make($request->query(), [
            'producto_id' => ['nullable', 'integer'],
            'tipo' => ['nullable', 'in:ENTRADA,SALIDA,AJUSTE'],
            'desde' => ['nullable', 'date'],
            'hasta' => ['nullable', 'date'],
        ])->validated();

        $consulta = DB::table("{$s}.movimientos_inventario as mi")
            ->join("{$s}.productos as p", 'p.id', '=', 'mi.producto_id')
            ->leftJoin("{$s}.usuarios as u", 'u.id', '=', 'mi.usuario_id')
            ->where('mi.empresa_id', $empresaId);

        if (! empty($validado['producto_id'])) {
            $consulta->where('mi.producto_id', $validado['producto_id']);
        }
        if (! empty($validado['tipo'])) {
            $consulta->where('mi.tipo', $validado['tipo']);
        }
        if (! empty($validado['desde'])) {
            $consulta->whereDate('mi.fecha', '>=', $validado['desde']);
        }
        if (! empty($validado['hasta'])) {
            $consulta->whereDate('mi.fecha', '<=', $validado['hasta']);
        }

        $filas = $consulta
            ->orderByDesc('mi.fecha')
            ->orderByDesc('mi.id')
            ->limit(300)
            ->get([
                'mi.id', 'mi.producto_id', 'p.codigo', 'p.nombre', 'mi.tipo', 'mi.cantidad',
                'mi.costo_unitario', 'mi.motivo', 'mi.referencia', 'mi.fecha', 'u.nombre_completo',
            ]);

        return response()->json([
            'total' => $filas->count(),
            'movimientos' => $filas->map(static fn ($f) => [
                'id' => (int) $f->id,
                'producto_id' => (int) $f->producto_id,
                'codigo' => (string) $f->codigo,
                'nombre' => (string) $f->nombre,
                'tipo' => (string) $f->tipo,
                'cantidad' => round((float) $f->cantidad, 2),
                'costo_unitario' => $f->costo_unitario === null ? null : (float) $f->costo_unitario,
                'motivo' => $f->motivo,
                'referencia' => $f->referencia,
                'fecha' => (string) $f->fecha,
                'usuario' => $f->nombre_completo,
            ])->all(),
        ]);
    }

    public function crearProducto(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $empresaId = Alcance::principal($request->attributes->get('visualgas_usuario'));

        $validado = Validator::make($request->all(), [
            'codigo' => ['required', 'string', 'max:20'],
            'nombre' => ['required', 'string', 'max:80'],
            'descripcion' => ['nullable', 'string', 'max:150'],
            'unidad' => ['nullable', 'string', 'max:15'],
            'precio_compra' => ['nullable', 'numeric', 'min:0'],
            'precio_venta' => ['nullable', 'numeric', 'min:0'],
            'stock_minimo' => ['nullable', 'numeric', 'min:0'],
        ])->validated();

        $codigo = strtoupper(trim($validado['codigo']));
        $existe = DB::table("{$s}.productos")
            ->where('empresa_id', $empresaId)
            ->where('codigo', $codigo)
            ->exists();
        if ($existe) {
            return response()->json(['message' => 'Ya existe un producto con ese código en la empresa.'], 409);
        }

        $id = DB::table("{$s}.productos")->insertGetId([
            'empresa_id' => $empresaId,
            'codigo' => $codigo,
            'nombre' => trim($validado['nombre']),
            'descripcion' => isset($validado['descripcion']) ? trim((string) $validado['descripcion']) : null,
            'unidad' => isset($validado['unidad']) && trim((string) $validado['unidad']) !== ''
                ? strtoupper(trim((string) $validado['unidad'])) : 'UNIDAD',
            'precio_compra' => isset($validado['precio_compra']) ? round((float) $validado['precio_compra'], 2) : null,
            'precio_venta' => isset($validado['precio_venta']) ? round((float) $validado['precio_venta'], 2) : null,
            'stock_minimo' => isset($validado['stock_minimo']) ? round((float) $validado['stock_minimo'], 2) : 0,
            'activo' => true,
        ], 'id');

        return response()->json([
            'message' => 'Producto registrado correctamente.',
            'producto_id' => (int) $id,
        ], 201);
    }

    public function editarProducto(Request $request, int $id): JsonResponse
    {
        $s = Schema::activo();
        $empresaId = Alcance::principal($request->attributes->get('visualgas_usuario'));

        $producto = DB::table("{$s}.productos")
            ->where('id', $id)
            ->where('empresa_id', $empresaId)
            ->first();

        if ($producto === null) {
            return response()->json(['message' => 'Producto no encontrado.'], 404);
        }

        $validado = Validator::make($request->all(), [
            'codigo' => ['required', 'string', 'max:20'],
            'nombre' => ['required', 'string', 'max:80'],
            'descripcion' => ['nullable', 'string', 'max:150'],
            'unidad' => ['nullable', 'string', 'max:15'],
            'precio_compra' => ['nullable', 'numeric', 'min:0'],
            'precio_venta' => ['nullable', 'numeric', 'min:0'],
            'stock_minimo' => ['nullable', 'numeric', 'min:0'],
        ])->validated();

        $codigo = strtoupper(trim($validado['codigo']));
        $duplicado = DB::table("{$s}.productos")
            ->where('empresa_id', $empresaId)
            ->where('codigo', $codigo)
            ->where('id', '<>', $id)
            ->exists();
        if ($duplicado) {
            return response()->json(['message' => 'Ya existe otro producto con ese código.'], 409);
        }

        DB::table("{$s}.productos")->where('id', $id)->update([
            'codigo' => $codigo,
            'nombre' => trim($validado['nombre']),
            'descripcion' => isset($validado['descripcion']) ? trim((string) $validado['descripcion']) : null,
            'unidad' => isset($validado['unidad']) && trim((string) $validado['unidad']) !== ''
                ? strtoupper(trim((string) $validado['unidad'])) : 'UNIDAD',
            'precio_compra' => isset($validado['precio_compra']) ? round((float) $validado['precio_compra'], 2) : null,
            'precio_venta' => isset($validado['precio_venta']) ? round((float) $validado['precio_venta'], 2) : null,
            'stock_minimo' => isset($validado['stock_minimo']) ? round((float) $validado['stock_minimo'], 2) : 0,
            'updated_at' => now(),
        ]);

        return response()->json(['message' => 'Producto actualizado correctamente.']);
    }

    public function desactivarProducto(Request $request, int $id): JsonResponse
    {
        $s = Schema::activo();
        $empresaId = Alcance::principal($request->attributes->get('visualgas_usuario'));

        $actualizado = DB::table("{$s}.productos")
            ->where('id', $id)
            ->where('empresa_id', $empresaId)
            ->update(['activo' => false, 'updated_at' => now()]);

        if (! $actualizado) {
            return response()->json(['message' => 'Producto no encontrado.'], 404);
        }

        return response()->json(['message' => 'Producto dado de baja (sin eliminar su historial).']);
    }

    public function crearMovimiento(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $usuario = $request->attributes->get('visualgas_usuario');
        $empresaId = Alcance::principal($usuario);

        $validado = Validator::make($request->all(), [
            'producto_id' => ['required', 'integer'],
            'tipo' => ['required', 'in:ENTRADA,SALIDA,AJUSTE'],
            'cantidad' => ['required', 'numeric', 'not_in:0'],
            'costo_unitario' => ['nullable', 'numeric', 'min:0'],
            'motivo' => ['nullable', 'string', 'max:120'],
            'referencia' => ['nullable', 'string', 'max:40'],
            'fecha' => ['required', 'date'],
        ])->validated();

        $producto = DB::table("{$s}.productos")
            ->where('id', $validado['producto_id'])
            ->where('empresa_id', $empresaId)
            ->first();

        if ($producto === null) {
            return response()->json(['message' => 'Producto no encontrado en la empresa.'], 404);
        }

        $cantidad = round((float) $validado['cantidad'], 2);
        $tipo = (string) $validado['tipo'];

        if (($tipo === 'ENTRADA' || $tipo === 'SALIDA') && $cantidad <= 0) {
            abort(422, 'La cantidad debe ser mayor a cero para entradas y salidas.');
        }

        if ($tipo === 'SALIDA') {
            $stockRow = DB::table("{$s}.movimientos_inventario")
                ->where('producto_id', $producto->id)
                ->selectRaw("coalesce(sum(case when tipo = 'SALIDA' then -cantidad else cantidad end), 0) AS stock")
                ->first();
            $stock = (float) ($stockRow->stock ?? 0);

            if ($cantidad > $stock + 0.001) {
                abort(422, sprintf('Stock insuficiente: disponible %.2f.', $stock));
            }
        }

        $id = DB::table("{$s}.movimientos_inventario")->insertGetId([
            'empresa_id' => $empresaId,
            'producto_id' => (int) $producto->id,
            'tipo' => $tipo,
            'cantidad' => $cantidad,
            'costo_unitario' => isset($validado['costo_unitario']) ? round((float) $validado['costo_unitario'], 2) : null,
            'motivo' => isset($validado['motivo']) ? trim((string) $validado['motivo']) : null,
            'referencia' => isset($validado['referencia']) ? trim((string) $validado['referencia']) : null,
            'fecha' => $validado['fecha'],
            'usuario_id' => (int) $usuario->id,
        ], 'id');

        return response()->json([
            'message' => 'Movimiento de inventario registrado correctamente.',
            'movimiento_id' => (int) $id,
        ], 201);
    }
}
