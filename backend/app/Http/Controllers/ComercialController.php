<?php

namespace App\Http\Controllers;

use App\Support\Alcance;
use App\Support\Schema;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

/**
 * Módulos comerciales: Proveedores, Compras, Cuentas por pagar y Cajas/Bancos.
 * Toda escritura usa la empresa principal del usuario; las lecturas respetan
 * el alcance multiempresa (A07).
 */
class ComercialController extends Controller
{
    private function empresaIds(Request $request): array
    {
        return Alcance::empresas($request->attributes->get('visualgas_usuario'));
    }

    private function empresaPrincipal(Request $request): int
    {
        return Alcance::principal($request->attributes->get('visualgas_usuario'));
    }

    private function errorBd(\Throwable $excepcion): JsonResponse
    {
        report($excepcion);

        return response()->json(['message' => 'No se pudo completar la operación en la base de datos.'], 500);
    }

    /* ================================================================== */
    /* PROVEEDORES                                                        */
    /* ================================================================== */

    /** GET /proveedores */
    public function listarProveedores(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $ids = $this->empresaIds($request);
        $busqueda = trim((string) $request->query('busqueda', ''));

        $consulta = DB::table("{$s}.proveedores")
            ->whereIn('empresa_id', $ids);

        if ($busqueda !== '') {
            $consulta->where(function ($w) use ($busqueda) {
                $w->where('razon_social', 'ilike', "%{$busqueda}%")
                  ->orWhere('nit', 'ilike', "%{$busqueda}%")
                  ->orWhere('email', 'ilike', "%{$busqueda}%");
            });
        }

        $proveedores = $consulta
            ->orderByDesc('activo')
            ->orderBy('razon_social')
            ->get(['id', 'razon_social', 'nit', 'telefono', 'email', 'direccion', 'activo', 'creado_en'])
            ->all();

        return response()->json([
            'total' => count($proveedores),
            'resumen' => [
                'proveedores' => count($proveedores),
                'activos' => count(array_filter($proveedores, static fn ($p) => (bool) $p->activo)),
            ],
            'proveedores' => $proveedores,
        ]);
    }

    /** POST /proveedores */
    public function crearProveedor(Request $request): JsonResponse
    {
        $validado = Validator::make($request->all(), [
            'razon_social' => ['required', 'string', 'min:2', 'max:160'],
            'nit' => ['nullable', 'string', 'max:30'],
            'telefono' => ['nullable', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:120'],
            'direccion' => ['nullable', 'string', 'max:255'],
        ])->validated();

        $s = Schema::activo();
        $empresaId = $this->empresaPrincipal($request);

        try {
            $id = DB::table("{$s}.proveedores")->insertGetId([
                'empresa_id' => $empresaId,
                'razon_social' => trim($validado['razon_social']),
                'nit' => isset($validado['nit']) ? strtoupper(trim($validado['nit'])) : null,
                'telefono' => $validado['telefono'] ?? null,
                'email' => $validado['email'] ?? null,
                'direccion' => $validado['direccion'] ?? null,
                'activo' => true,
                'creado_en' => now(),
                'actualizado_en' => now(),
            ]);

            return response()->json(['message' => 'Proveedor registrado correctamente.', 'proveedor_id' => (int) $id], 201);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }

    /** PUT /proveedores/{id} */
    public function editarProveedor(Request $request, int $id): JsonResponse
    {
        $validado = Validator::make($request->all(), [
            'razon_social' => ['required', 'string', 'min:2', 'max:160'],
            'nit' => ['nullable', 'string', 'max:30'],
            'telefono' => ['nullable', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:120'],
            'direccion' => ['nullable', 'string', 'max:255'],
            'activo' => ['nullable', 'boolean'],
        ])->validated();

        $s = Schema::activo();
        $empresaId = $this->empresaPrincipal($request);

        $proveedor = DB::table("{$s}.proveedores")
            ->where('empresa_id', $empresaId)->where('id', $id)->exists();
        if (! $proveedor) {
            return response()->json(['message' => 'Proveedor no encontrado.'], 404);
        }

        $cambios = [
            'razon_social' => trim($validado['razon_social']),
            'nit' => isset($validado['nit']) ? strtoupper(trim($validado['nit'])) : null,
            'telefono' => $validado['telefono'] ?? null,
            'email' => $validado['email'] ?? null,
            'direccion' => $validado['direccion'] ?? null,
            'actualizado_en' => now(),
        ];
        if (isset($validado['activo'])) {
            $cambios['activo'] = (bool) $validado['activo'];
        }

        try {
            DB::table("{$s}.proveedores")->where('id', $id)->update($cambios);

            return response()->json(['message' => 'Proveedor actualizado correctamente.']);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }

    /** DELETE /proveedores/{id} — desactiva (conserva historial). */
    public function eliminarProveedor(Request $request, int $id): JsonResponse
    {
        $s = Schema::activo();
        $empresaId = $this->empresaPrincipal($request);

        $proveedor = DB::table("{$s}.proveedores")
            ->where('empresa_id', $empresaId)->where('id', $id)->exists();
        if (! $proveedor) {
            return response()->json(['message' => 'Proveedor no encontrado.'], 404);
        }

        DB::table("{$s}.proveedores")->where('id', $id)->update(['activo' => false, 'actualizado_en' => now()]);

        return response()->json(['message' => 'Proveedor desactivado correctamente.']);
    }

    /* ================================================================== */
    /* COMPRAS                                                            */
    /* ================================================================== */

    /** GET /compras */
    public function listarCompras(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $ids = $this->empresaIds($request);
        $busqueda = trim((string) $request->query('busqueda', ''));

        $consulta = DB::table("{$s}.compras as c")
            ->join("{$s}.proveedores as p", 'p.id', '=', 'c.proveedor_id')
            ->whereIn('c.empresa_id', $ids);

        if ($busqueda !== '') {
            $consulta->where(function ($w) use ($busqueda) {
                $w->where('p.razon_social', 'ilike', "%{$busqueda}%")
                  ->orWhere('c.numero_documento', 'ilike', "%{$busqueda}%");
            });
        }

        $compras = $consulta->orderByDesc('c.fecha')->orderByDesc('c.id')
            ->get([
                'c.id', 'c.proveedor_id', 'p.razon_social AS proveedor', 'c.fecha',
                'c.numero_documento', 'c.tipo', 'c.monto_bob', 'c.monto_usd',
                'c.moneda', 'c.estado', 'c.observaciones',
            ])->all();

        $totalBob = array_sum(array_map(static fn ($c) => (float) ($c->monto_bob ?? 0), $compras));
        $totalUsd = array_sum(array_map(static fn ($c) => (float) ($c->monto_usd ?? 0), $compras));

        return response()->json([
            'total' => count($compras),
            'resumen' => [
                'compras' => count($compras),
                'total_bob' => round($totalBob, 2),
                'total_usd' => round($totalUsd, 2),
                'pendientes' => count(array_filter($compras, static fn ($c) => $c->estado === 'PENDIENTE')),
            ],
            'compras' => $compras,
        ]);
    }

    /** POST /compras */
    public function crearCompra(Request $request): JsonResponse
    {
        $validado = Validator::make($request->all(), [
            'proveedor_id' => ['required', 'integer'],
            'fecha' => ['required', 'date'],
            'numero_documento' => ['nullable', 'string', 'max:40'],
            'tipo' => ['nullable', 'in:COMPRA,SERVICIO'],
            'monto_bob' => ['nullable', 'numeric', 'min:0'],
            'monto_usd' => ['nullable', 'numeric', 'min:0'],
            'moneda' => ['required', 'integer', 'in:1,2'],
            'estado' => ['nullable', 'in:PENDIENTE,PAGADA'],
            'observaciones' => ['nullable', 'string', 'max:255'],
        ])->validated();

        $s = Schema::activo();
        $empresaId = $this->empresaPrincipal($request);

        $proveedor = DB::table("{$s}.proveedores")
            ->where('empresa_id', $empresaId)->where('id', $validado['proveedor_id'])->exists();
        if (! $proveedor) {
            return response()->json(['message' => 'El proveedor indicado no existe.'], 422);
        }
        if ((float) ($validado['monto_bob'] ?? 0) <= 0 && (float) ($validado['monto_usd'] ?? 0) <= 0) {
            return response()->json(['message' => 'La compra debe tener un monto mayor a cero.'], 422);
        }

        try {
            $id = DB::table("{$s}.compras")->insertGetId([
                'empresa_id' => $empresaId,
                'proveedor_id' => (int) $validado['proveedor_id'],
                'fecha' => $validado['fecha'],
                'numero_documento' => $validado['numero_documento'] ?? null,
                'tipo' => $validado['tipo'] ?? 'COMPRA',
                'monto_bob' => $validado['monto_bob'] ?? null,
                'monto_usd' => $validado['monto_usd'] ?? null,
                'moneda' => (int) $validado['moneda'],
                'estado' => $validado['estado'] ?? 'PENDIENTE',
                'observaciones' => $validado['observaciones'] ?? null,
                'creado_en' => now(),
                'actualizado_en' => now(),
            ]);

            return response()->json(['message' => 'Compra registrada correctamente.', 'compra_id' => (int) $id], 201);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }

    /** PUT /compras/{id} */
    public function editarCompra(Request $request, int $id): JsonResponse
    {
        $validado = Validator::make($request->all(), [
            'proveedor_id' => ['required', 'integer'],
            'fecha' => ['required', 'date'],
            'numero_documento' => ['nullable', 'string', 'max:40'],
            'tipo' => ['nullable', 'in:COMPRA,SERVICIO'],
            'monto_bob' => ['nullable', 'numeric', 'min:0'],
            'monto_usd' => ['nullable', 'numeric', 'min:0'],
            'moneda' => ['required', 'integer', 'in:1,2'],
            'estado' => ['nullable', 'in:PENDIENTE,PAGADA'],
            'observaciones' => ['nullable', 'string', 'max:255'],
        ])->validated();

        $s = Schema::activo();
        $empresaId = $this->empresaPrincipal($request);

        $compra = DB::table("{$s}.compras")->where('empresa_id', $empresaId)->where('id', $id)->exists();
        if (! $compra) {
            return response()->json(['message' => 'Compra no encontrada.'], 404);
        }

        try {
            DB::table("{$s}.compras")->where('id', $id)->update([
                'proveedor_id' => (int) $validado['proveedor_id'],
                'fecha' => $validado['fecha'],
                'numero_documento' => $validado['numero_documento'] ?? null,
                'tipo' => $validado['tipo'] ?? 'COMPRA',
                'monto_bob' => $validado['monto_bob'] ?? null,
                'monto_usd' => $validado['monto_usd'] ?? null,
                'moneda' => (int) $validado['moneda'],
                'estado' => $validado['estado'] ?? 'PENDIENTE',
                'observaciones' => $validado['observaciones'] ?? null,
                'actualizado_en' => now(),
            ]);

            return response()->json(['message' => 'Compra actualizada correctamente.']);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }

    /** DELETE /compras/{id} */
    public function eliminarCompra(Request $request, int $id): JsonResponse
    {
        $s = Schema::activo();
        $empresaId = $this->empresaPrincipal($request);

        $compra = DB::table("{$s}.compras")->where('empresa_id', $empresaId)->where('id', $id)->exists();
        if (! $compra) {
            return response()->json(['message' => 'Compra no encontrada.'], 404);
        }
        if (DB::table("{$s}.cuentas_por_pagar")->where('compra_id', $id)->exists()) {
            return response()->json(['message' => 'La compra tiene cuentas por pagar asociadas.'], 409);
        }

        DB::table("{$s}.compras")->where('id', $id)->delete();

        return response()->json(['message' => 'Compra eliminada correctamente.']);
    }

    /* ================================================================== */
    /* CUENTAS POR PAGAR                                                  */
    /* ================================================================== */

    /** GET /cuentas-por-pagar */
    public function listarCxp(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $ids = $this->empresaIds($request);
        $busqueda = trim((string) $request->query('busqueda', ''));

        $consulta = DB::table("{$s}.cuentas_por_pagar as c")
            ->join("{$s}.proveedores as p", 'p.id', '=', 'c.proveedor_id')
            ->whereIn('c.empresa_id', $ids);

        if ($busqueda !== '') {
            $consulta->where(function ($w) use ($busqueda) {
                $w->where('p.razon_social', 'ilike', "%{$busqueda}%")
                  ->orWhere('c.numero_documento', 'ilike', "%{$busqueda}%");
            });
        }

        $filas = $consulta->orderBy('c.fecha')->orderBy('c.id')
            ->get([
                'c.id', 'c.proveedor_id', 'p.razon_social AS proveedor', 'c.compra_id',
                'c.fecha', 'c.fecha_vencimiento', 'c.numero_documento',
                'c.monto_bob', 'c.monto_usd', 'c.moneda', 'c.estado', 'c.observaciones',
                DB::raw("(SELECT COALESCE(SUM(pg.monto), 0) FROM {$s}.pagos_cuentas_por_pagar pg WHERE pg.cxp_id = c.id) AS pagado"),
            ])->all();

        $hoy = now()->toDateString();
        $cuentas = [];
        $pendienteBob = 0.0;
        $pendienteUsd = 0.0;
        $vencidas = 0;

        foreach ($filas as $f) {
            $monto = (float) ($f->moneda === 2 ? ($f->monto_usd ?? 0) : ($f->monto_bob ?? 0));
            $saldo = round($monto - (float) $f->pagado, 2);
            $estado = $saldo <= 0.005 ? 'PAGADA' : ((float) $f->pagado > 0 ? 'PARCIAL' : 'PENDIENTE');
            $vencida = $saldo > 0.005 && $f->fecha_vencimiento !== null && $f->fecha_vencimiento < $hoy;

            if ($saldo > 0.005) {
                $f->moneda === 2 ? $pendienteUsd += $saldo : $pendienteBob += $saldo;
            }
            if ($vencida) {
                $vencidas++;
            }

            $f->pagado = round((float) $f->pagado, 2);
            $f->saldo = $saldo;
            $f->estado = $estado;
            $f->vencida = $vencida;
            $cuentas[] = $f;
        }

        return response()->json([
            'total' => count($cuentas),
            'resumen' => [
                'cuentas' => count($cuentas),
                'pendiente_bob' => round($pendienteBob, 2),
                'pendiente_usd' => round($pendienteUsd, 2),
                'vencidas' => $vencidas,
            ],
            'cuentas' => $cuentas,
        ]);
    }

    /** POST /cuentas-por-pagar */
    public function crearCxp(Request $request): JsonResponse
    {
        $validado = Validator::make($request->all(), [
            'proveedor_id' => ['required', 'integer'],
            'compra_id' => ['nullable', 'integer'],
            'fecha' => ['required', 'date'],
            'fecha_vencimiento' => ['nullable', 'date', 'after_or_equal:fecha'],
            'numero_documento' => ['nullable', 'string', 'max:40'],
            'monto_bob' => ['nullable', 'numeric', 'min:0'],
            'monto_usd' => ['nullable', 'numeric', 'min:0'],
            'moneda' => ['required', 'integer', 'in:1,2'],
            'observaciones' => ['nullable', 'string', 'max:255'],
        ])->validated();

        $s = Schema::activo();
        $empresaId = $this->empresaPrincipal($request);

        $proveedor = DB::table("{$s}.proveedores")
            ->where('empresa_id', $empresaId)->where('id', $validado['proveedor_id'])->exists();
        if (! $proveedor) {
            return response()->json(['message' => 'El proveedor indicado no existe.'], 422);
        }
        if ((float) ($validado['monto_bob'] ?? 0) <= 0 && (float) ($validado['monto_usd'] ?? 0) <= 0) {
            return response()->json(['message' => 'La cuenta por pagar debe tener un monto mayor a cero.'], 422);
        }

        try {
            $id = DB::table("{$s}.cuentas_por_pagar")->insertGetId([
                'empresa_id' => $empresaId,
                'proveedor_id' => (int) $validado['proveedor_id'],
                'compra_id' => $validado['compra_id'] ?? null,
                'fecha' => $validado['fecha'],
                'fecha_vencimiento' => $validado['fecha_vencimiento'] ?? null,
                'numero_documento' => $validado['numero_documento'] ?? null,
                'monto_bob' => $validado['monto_bob'] ?? null,
                'monto_usd' => $validado['monto_usd'] ?? null,
                'moneda' => (int) $validado['moneda'],
                'estado' => 'PENDIENTE',
                'observaciones' => $validado['observaciones'] ?? null,
                'creado_en' => now(),
                'actualizado_en' => now(),
            ]);

            return response()->json(['message' => 'Cuenta por pagar registrada correctamente.', 'cxp_id' => (int) $id], 201);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }

    /** PUT /cuentas-por-pagar/{id} */
    public function editarCxp(Request $request, int $id): JsonResponse
    {
        $validado = Validator::make($request->all(), [
            'proveedor_id' => ['required', 'integer'],
            'compra_id' => ['nullable', 'integer'],
            'fecha' => ['required', 'date'],
            'fecha_vencimiento' => ['nullable', 'date', 'after_or_equal:fecha'],
            'numero_documento' => ['nullable', 'string', 'max:40'],
            'monto_bob' => ['nullable', 'numeric', 'min:0'],
            'monto_usd' => ['nullable', 'numeric', 'min:0'],
            'moneda' => ['required', 'integer', 'in:1,2'],
            'observaciones' => ['nullable', 'string', 'max:255'],
        ])->validated();

        $s = Schema::activo();
        $empresaId = $this->empresaPrincipal($request);

        $cxp = DB::table("{$s}.cuentas_por_pagar")->where('empresa_id', $empresaId)->where('id', $id)->exists();
        if (! $cxp) {
            return response()->json(['message' => 'Cuenta por pagar no encontrada.'], 404);
        }

        try {
            DB::table("{$s}.cuentas_por_pagar")->where('id', $id)->update([
                'proveedor_id' => (int) $validado['proveedor_id'],
                'compra_id' => $validado['compra_id'] ?? null,
                'fecha' => $validado['fecha'],
                'fecha_vencimiento' => $validado['fecha_vencimiento'] ?? null,
                'numero_documento' => $validado['numero_documento'] ?? null,
                'monto_bob' => $validado['monto_bob'] ?? null,
                'monto_usd' => $validado['monto_usd'] ?? null,
                'moneda' => (int) $validado['moneda'],
                'observaciones' => $validado['observaciones'] ?? null,
                'actualizado_en' => now(),
            ]);

            return response()->json(['message' => 'Cuenta por pagar actualizada correctamente.']);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }

    /** DELETE /cuentas-por-pagar/{id} */
    public function eliminarCxp(Request $request, int $id): JsonResponse
    {
        $s = Schema::activo();
        $empresaId = $this->empresaPrincipal($request);

        $cxp = DB::table("{$s}.cuentas_por_pagar")->where('empresa_id', $empresaId)->where('id', $id)->exists();
        if (! $cxp) {
            return response()->json(['message' => 'Cuenta por pagar no encontrada.'], 404);
        }
        if (DB::table("{$s}.pagos_cuentas_por_pagar")->where('cxp_id', $id)->exists()) {
            return response()->json(['message' => 'La cuenta tiene pagos registrados.'], 409);
        }

        DB::table("{$s}.cuentas_por_pagar")->where('id', $id)->delete();

        return response()->json(['message' => 'Cuenta por pagar eliminada correctamente.']);
    }

    /** POST /cuentas-por-pagar/{id}/pagos */
    public function registrarPagoCxp(Request $request, int $id): JsonResponse
    {
        $validado = Validator::make($request->all(), [
            'fecha' => ['required', 'date'],
            'monto' => ['required', 'numeric', 'min:0.01'],
            'moneda' => ['required', 'integer', 'in:1,2'],
            'numero_documento_pago' => ['nullable', 'string', 'max:40'],
            'observaciones' => ['nullable', 'string', 'max:255'],
        ])->validated();

        $s = Schema::activo();
        $empresaId = $this->empresaPrincipal($request);

        $cxp = DB::table("{$s}.cuentas_por_pagar")
            ->where('empresa_id', $empresaId)->where('id', $id)
            ->first(['id', 'monto_bob', 'monto_usd', 'moneda']);
        if ($cxp === null) {
            return response()->json(['message' => 'Cuenta por pagar no encontrada.'], 404);
        }

        $total = (float) ($cxp->moneda === 2 ? ($cxp->monto_usd ?? 0) : ($cxp->monto_bob ?? 0));
        $pagado = (float) DB::table("{$s}.pagos_cuentas_por_pagar")->where('cxp_id', $id)->sum('monto');
        if ((float) $validado['monto'] > round($total - $pagado, 2) + 0.005) {
            return response()->json(['message' => 'El pago supera el saldo pendiente de la cuenta.'], 422);
        }

        try {
            $pagoId = DB::table("{$s}.pagos_cuentas_por_pagar")->insertGetId([
                'empresa_id' => $empresaId,
                'cxp_id' => $id,
                'fecha' => $validado['fecha'],
                'monto' => $validado['monto'],
                'moneda' => (int) $validado['moneda'],
                'numero_documento_pago' => $validado['numero_documento_pago'] ?? null,
                'observaciones' => $validado['observaciones'] ?? null,
                'creado_en' => now(),
            ]);

            $saldo = round($total - ($pagado + (float) $validado['monto']), 2);
            DB::table("{$s}.cuentas_por_pagar")->where('id', $id)->update([
                'estado' => $saldo <= 0.005 ? 'PAGADA' : 'PARCIAL',
                'actualizado_en' => now(),
            ]);

            return response()->json(['message' => 'Pago registrado correctamente.', 'pago_id' => (int) $pagoId], 201);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }

    /* ================================================================== */
    /* CAJAS Y BANCOS                                                     */
    /* ================================================================== */

    /** GET /cajas-bancos */
    public function listarCajas(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $ids = $this->empresaIds($request);

        $cajas = DB::table("{$s}.cajas_bancos as cb")
            ->whereIn('cb.empresa_id', $ids)
            ->orderByDesc('cb.activo')->orderBy('cb.nombre')
            ->get([
                'cb.id', 'cb.nombre', 'cb.tipo', 'cb.moneda', 'cb.banco',
                'cb.numero_cuenta', 'cb.saldo_inicial', 'cb.activo',
                DB::raw("(SELECT COALESCE(SUM(CASE WHEN m.tipo = 'INGRESO' THEN m.monto ELSE -m.monto END), 0)
                          FROM {$s}.movimientos_cajas_bancos m WHERE m.caja_id = cb.id) AS movimientos"),
            ])->all();

        $saldoBob = 0.0;
        $saldoUsd = 0.0;
        foreach ($cajas as $caja) {
            $caja->saldo = round((float) $caja->saldo_inicial + (float) $caja->movimientos, 2);
            $caja->moneda_descripcion = (int) $caja->moneda === 2 ? 'USD' : 'BOB';
            if ((int) $caja->moneda === 2) {
                $saldoUsd += $caja->saldo;
            } else {
                $saldoBob += $caja->saldo;
            }
        }

        return response()->json([
            'total' => count($cajas),
            'resumen' => [
                'cajas' => count($cajas),
                'activas' => count(array_filter($cajas, static fn ($c) => (bool) $c->activo)),
                'saldo_bob' => round($saldoBob, 2),
                'saldo_usd' => round($saldoUsd, 2),
            ],
            'cajas' => $cajas,
        ]);
    }

    /** POST /cajas-bancos */
    public function crearCaja(Request $request): JsonResponse
    {
        $validado = Validator::make($request->all(), [
            'nombre' => ['required', 'string', 'min:2', 'max:80'],
            'tipo' => ['required', 'in:CAJA,BANCO'],
            'moneda' => ['required', 'integer', 'in:1,2'],
            'banco' => ['nullable', 'string', 'max:80'],
            'numero_cuenta' => ['nullable', 'string', 'max:40'],
            'saldo_inicial' => ['nullable', 'numeric'],
        ])->validated();

        $s = Schema::activo();
        $empresaId = $this->empresaPrincipal($request);

        try {
            $id = DB::table("{$s}.cajas_bancos")->insertGetId([
                'empresa_id' => $empresaId,
                'nombre' => trim($validado['nombre']),
                'tipo' => $validado['tipo'],
                'moneda' => (int) $validado['moneda'],
                'banco' => $validado['banco'] ?? null,
                'numero_cuenta' => $validado['numero_cuenta'] ?? null,
                'saldo_inicial' => $validado['saldo_inicial'] ?? 0,
                'activo' => true,
                'creado_en' => now(),
                'actualizado_en' => now(),
            ]);

            return response()->json(['message' => 'Caja/banco registrado correctamente.', 'caja_id' => (int) $id], 201);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }

    /** PUT /cajas-bancos/{id} */
    public function editarCaja(Request $request, int $id): JsonResponse
    {
        $validado = Validator::make($request->all(), [
            'nombre' => ['required', 'string', 'min:2', 'max:80'],
            'tipo' => ['required', 'in:CAJA,BANCO'],
            'moneda' => ['required', 'integer', 'in:1,2'],
            'banco' => ['nullable', 'string', 'max:80'],
            'numero_cuenta' => ['nullable', 'string', 'max:40'],
            'saldo_inicial' => ['nullable', 'numeric'],
            'activo' => ['nullable', 'boolean'],
        ])->validated();

        $s = Schema::activo();
        $empresaId = $this->empresaPrincipal($request);

        $caja = DB::table("{$s}.cajas_bancos")->where('empresa_id', $empresaId)->where('id', $id)->exists();
        if (! $caja) {
            return response()->json(['message' => 'Caja/banco no encontrado.'], 404);
        }

        $cambios = [
            'nombre' => trim($validado['nombre']),
            'tipo' => $validado['tipo'],
            'moneda' => (int) $validado['moneda'],
            'banco' => $validado['banco'] ?? null,
            'numero_cuenta' => $validado['numero_cuenta'] ?? null,
            'saldo_inicial' => $validado['saldo_inicial'] ?? 0,
            'actualizado_en' => now(),
        ];
        if (isset($validado['activo'])) {
            $cambios['activo'] = (bool) $validado['activo'];
        }

        try {
            DB::table("{$s}.cajas_bancos")->where('id', $id)->update($cambios);

            return response()->json(['message' => 'Caja/banco actualizado correctamente.']);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }

    /** DELETE /cajas-bancos/{id} — desactiva. */
    public function eliminarCaja(Request $request, int $id): JsonResponse
    {
        $s = Schema::activo();
        $empresaId = $this->empresaPrincipal($request);

        $caja = DB::table("{$s}.cajas_bancos")->where('empresa_id', $empresaId)->where('id', $id)->exists();
        if (! $caja) {
            return response()->json(['message' => 'Caja/banco no encontrado.'], 404);
        }

        DB::table("{$s}.cajas_bancos")->where('id', $id)->update(['activo' => false, 'actualizado_en' => now()]);

        return response()->json(['message' => 'Caja/banco desactivado correctamente.']);
    }

    /** GET /cajas-bancos/{id}/movimientos */
    public function listarMovimientosCaja(Request $request, int $id): JsonResponse
    {
        $s = Schema::activo();
        $ids = $this->empresaIds($request);

        $caja = DB::table("{$s}.cajas_bancos")
            ->whereIn('empresa_id', $ids)->where('id', $id)
            ->first(['id', 'nombre', 'tipo', 'moneda', 'saldo_inicial']);
        if ($caja === null) {
            return response()->json(['message' => 'Caja/banco no encontrado.'], 404);
        }

        $movimientos = DB::table("{$s}.movimientos_cajas_bancos")
            ->where('caja_id', $id)
            ->orderByDesc('fecha')->orderByDesc('id')
            ->get(['id', 'tipo', 'fecha', 'monto', 'concepto', 'referencia'])
            ->all();

        $saldo = (float) $caja->saldo_inicial;
        foreach ($movimientos as $m) {
            $saldo += $m->tipo === 'INGRESO' ? (float) $m->monto : -(float) $m->monto;
            $m->saldo = round($saldo, 2);
        }

        return response()->json([
            'caja' => $caja,
            'total' => count($movimientos),
            'saldo' => round($saldo, 2),
            'movimientos' => $movimientos,
        ]);
    }

    /** POST /cajas-bancos/{id}/movimientos */
    public function crearMovimientoCaja(Request $request, int $id): JsonResponse
    {
        $validado = Validator::make($request->all(), [
            'tipo' => ['required', 'in:INGRESO,EGRESO'],
            'fecha' => ['required', 'date'],
            'monto' => ['required', 'numeric', 'min:0.01'],
            'concepto' => ['required', 'string', 'min:2', 'max:160'],
            'referencia' => ['nullable', 'string', 'max:60'],
        ])->validated();

        $s = Schema::activo();
        $empresaId = $this->empresaPrincipal($request);

        $caja = DB::table("{$s}.cajas_bancos")
            ->where('empresa_id', $empresaId)->where('id', $id)
            ->first(['id', 'saldo_inicial']);
        if ($caja === null) {
            return response()->json(['message' => 'Caja/banco no encontrado.'], 404);
        }

        if ($validado['tipo'] === 'EGRESO') {
            $ingresos = (float) DB::table("{$s}.movimientos_cajas_bancos")->where('caja_id', $id)->where('tipo', 'INGRESO')->sum('monto');
            $egresos = (float) DB::table("{$s}.movimientos_cajas_bancos")->where('caja_id', $id)->where('tipo', 'EGRESO')->sum('monto');
            $disponible = (float) $caja->saldo_inicial + $ingresos - $egresos;
            if ((float) $validado['monto'] > $disponible + 0.005) {
                return response()->json(['message' => 'El egreso supera el saldo disponible ('.number_format($disponible, 2).').'], 422);
            }
        }

        try {
            $movimientoId = DB::table("{$s}.movimientos_cajas_bancos")->insertGetId([
                'empresa_id' => $empresaId,
                'caja_id' => $id,
                'tipo' => $validado['tipo'],
                'fecha' => $validado['fecha'],
                'monto' => $validado['monto'],
                'concepto' => trim($validado['concepto']),
                'referencia' => $validado['referencia'] ?? null,
                'creado_en' => now(),
            ]);

            return response()->json(['message' => 'Movimiento registrado correctamente.', 'movimiento_id' => (int) $movimientoId], 201);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }
}
