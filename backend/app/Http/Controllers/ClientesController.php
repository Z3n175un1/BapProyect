<?php

namespace App\Http\Controllers;

use App\Support\Schema;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

/**
 * Módulo `gestion_clientes` (FASE 3 · Cuentas por cobrar) — CRUD de clientes.
 *
 * - Acceso por modulo.visualgas:gestion_clientes (OPERADOR y AUXILIAR, A06).
 * - Catálogos servidos junto al listado (tipos de documento y de cliente)
 *   para que el selector del modal no necesite otra llamada.
 * - Unicidad (tipo_documento, numero_documento) -> 409.
 * - Tablas según el DDL del dueño (16/11): cliente / tipo_documento /
 *   tipo_cliente (singular). El contrato JSON se mantiene igual que antes
 *   (tipo_documento_id, tipo_cliente_id, telefono_1, telefono_2) para no
 *   tocar el frontend: se resuelven con alias en el SELECT.
 */
class ClientesController extends Controller
{
    private const LIMITE_LISTA = 200;

    /* ===================================================================== */
    /* GET /api/clientes                                                     */
    /* ===================================================================== */
    public function listar(Request $request): JsonResponse
    {
        $validado = Validator::make($request->query(), [
            'busqueda' => ['nullable', 'string', 'max:80'],
        ])->validated() + ['busqueda' => trim((string) $request->query('busqueda', ''))];

        $consulta = DB::table(Schema::t('cliente').' as c')
            ->join(Schema::t('tipo_documento').' as td', 'td.id', '=', 'c.tipo_documento')
            ->join(Schema::t('tipo_cliente').' as tc', 'tc.id', '=', 'c.tipo_cliente')
            ->orderBy('c.razon_social')
            ->limit(self::LIMITE_LISTA);

        if ($validado['busqueda'] !== '') {
            $aguja = '%'.$validado['busqueda'].'%';
            $consulta->where(function ($filtro) use ($aguja) {
                $filtro->where('c.razon_social', 'ilike', $aguja)
                    ->orWhere('c.numero_documento', 'ilike', $aguja)
                    ->orWhere('c.email', 'ilike', $aguja);
            });
        }

        $clientes = $consulta->get([
            'c.id', 'c.razon_social', 'c.tipo_documento AS tipo_documento_id', 'td.descripcion AS tipo_documento',
            'c.numero_documento', 'c.tipo_cliente AS tipo_cliente_id', 'tc.descripcion AS tipo_cliente',
            'c.direccion', 'c.email', 'c.telefono1 AS telefono_1', 'c.telefono2 AS telefono_2',
        ])->all();

        return response()->json([
            'total' => count($clientes),
            'clientes' => array_map(static fn (object $c) => [
                'id' => (int) $c->id,
                'razon_social' => (string) $c->razon_social,
                'tipo_documento_id' => (int) $c->tipo_documento_id,
                'tipo_documento' => (string) $c->tipo_documento,
                'numero_documento' => (string) $c->numero_documento,
                'tipo_cliente_id' => (int) $c->tipo_cliente_id,
                'tipo_cliente' => (string) $c->tipo_cliente,
                'direccion' => $c->direccion,
                'email' => $c->email,
                'telefono_1' => $c->telefono_1,
                'telefono_2' => $c->telefono_2,
            ], $clientes),
        ]);
    }

    /* ===================================================================== */
    /* GET /api/clientes/catalogos — tipos de documento y de cliente          */
    /* ===================================================================== */
    public function catalogos(): JsonResponse
    {
        return response()->json([
            'tipos_documento' => DB::table(Schema::t('tipo_documento'))
                ->orderBy('id')->get(['id', 'descripcion'])->all(),
            'tipos_cliente' => DB::table(Schema::t('tipo_cliente'))
                ->orderBy('id')->get(['id', 'descripcion'])->all(),
        ]);
    }

    /* ===================================================================== */
    /* POST /api/clientes                                                    */
    /* ===================================================================== */
    public function crear(Request $request): JsonResponse
    {
        $validado = $this->validar($request);

        $duplicado = DB::table(Schema::t('cliente'))
            ->where('tipo_documento', $validado['tipo_documento_id'])
            ->where('numero_documento', $validado['numero_documento'])
            ->exists();

        if ($duplicado) {
            return response()->json([
                'message' => 'Ya existe un cliente con ese tipo y número de documento.',
            ], 409);
        }

        $id = DB::table(Schema::t('cliente'))->insertGetId($this->columnas($validado));

        $cliente = DB::table(Schema::t('cliente').' as c')
            ->join(Schema::t('tipo_documento').' as td', 'td.id', '=', 'c.tipo_documento')
            ->join(Schema::t('tipo_cliente').' as tc', 'tc.id', '=', 'c.tipo_cliente')
            ->where('c.id', $id)
            ->first([
                'c.id', 'c.razon_social', 'c.tipo_documento AS tipo_documento_id', 'td.descripcion AS tipo_documento',
                'c.numero_documento', 'c.tipo_cliente AS tipo_cliente_id', 'tc.descripcion AS tipo_cliente',
                'c.direccion', 'c.email', 'c.telefono1 AS telefono_1', 'c.telefono2 AS telefono_2',
            ]);

        return response()->json([
            'message' => 'Cliente creado correctamente.',
            'cliente' => $this->aArray($cliente),
        ], 201);
    }

    /* ===================================================================== */
    /* PUT /api/clientes/{id}                                                */
    /* ===================================================================== */
    public function editar(Request $request, int $id): JsonResponse
    {
        $existe = DB::table(Schema::t('cliente'))->where('id', $id)->exists();

        if (! $existe) {
            return response()->json(['message' => 'Cliente no encontrado.'], 404);
        }

        $validado = $this->validar($request);

        $duplicado = DB::table(Schema::t('cliente'))
            ->where('tipo_documento', $validado['tipo_documento_id'])
            ->where('numero_documento', $validado['numero_documento'])
            ->where('id', '!=', $id)
            ->exists();

        if ($duplicado) {
            return response()->json([
                'message' => 'Ya existe otro cliente con ese tipo y número de documento.',
            ], 409);
        }

        /* PUT exige payload completo: las claves del request se mapean a las
           columnas del nuevo DDL (tipo_documento/tipo_cliente/telefono1...). */
        DB::table(Schema::t('cliente'))->where('id', $id)->update([
            'razon_social' => $validado['razon_social'],
            'tipo_documento' => $validado['tipo_documento_id'],
            'numero_documento' => $validado['numero_documento'],
            'tipo_cliente' => $validado['tipo_cliente_id'],
            'direccion' => $validado['direccion'] ?? null,
            'email' => $validado['email'] ?? null,
            'telefono1' => $validado['telefono_1'] ?? null,
            'telefono2' => $validado['telefono_2'] ?? null,
        ]);

        $cliente = DB::table(Schema::t('cliente').' as c')
            ->join(Schema::t('tipo_documento').' as td', 'td.id', '=', 'c.tipo_documento')
            ->join(Schema::t('tipo_cliente').' as tc', 'tc.id', '=', 'c.tipo_cliente')
            ->where('c.id', $id)
            ->first([
                'c.id', 'c.razon_social', 'c.tipo_documento AS tipo_documento_id', 'td.descripcion AS tipo_documento',
                'c.numero_documento', 'c.tipo_cliente AS tipo_cliente_id', 'tc.descripcion AS tipo_cliente',
                'c.direccion', 'c.email', 'c.telefono1 AS telefono_1', 'c.telefono2 AS telefono_2',
            ]);

        return response()->json([
            'message' => 'Cliente actualizado correctamente.',
            'cliente' => $this->aArray($cliente),
        ]);
    }

    /* ===================================================================== */
    /* DELETE /api/clientes/{id}                                             */
    /* ===================================================================== */
    public function eliminar(int $id): JsonResponse
    {
        $eliminado = DB::table(Schema::t('cliente'))->where('id', $id)->delete();

        if (! $eliminado) {
            return response()->json(['message' => 'Cliente no encontrado.'], 404);
        }

        return response()->json(['message' => 'Cliente eliminado correctamente.']);
    }

    /* ===================================================================== */
    /* Utilidades                                                            */
    /* ===================================================================== */
    private function validar(Request $request): array
    {
        /* Nota: no se usa exists: porque con esquema calificado Laravel
           interpretaría 'test' como nombre de conexión. */
        $validado = Validator::make($request->all(), [
            'razon_social' => ['required', 'string', 'max:50'],
            'tipo_documento_id' => ['required', 'integer'],
            'numero_documento' => ['required', 'string', 'max:12'],
            'tipo_cliente_id' => ['required', 'integer'],
            'direccion' => ['nullable', 'string', 'max:50'],
            'email' => ['nullable', 'email', 'max:80'],
            'telefono_1' => ['nullable', 'string', 'max:12'],
            'telefono_2' => ['nullable', 'string', 'max:12'],
        ])->validated();

        $catTipoDoc = DB::table(Schema::t('tipo_documento'))
            ->where('id', $validado['tipo_documento_id'])->exists();
        $catTipoCliente = DB::table(Schema::t('tipo_cliente'))
            ->where('id', $validado['tipo_cliente_id'])->exists();

        abort_unless($catTipoDoc, 422, 'El tipo de documento indicado no existe.');
        abort_unless($catTipoCliente, 422, 'El tipo de cliente indicado no existe.');

        return $validado;
    }

    private function columnas(array $validado): array
    {
        return [
            'id' => $this->siguienteId(),
            'razon_social' => $validado['razon_social'],
            'tipo_documento' => $validado['tipo_documento_id'],
            'numero_documento' => $validado['numero_documento'],
            'tipo_cliente' => $validado['tipo_cliente_id'],
            'direccion' => $validado['direccion'] ?? null,
            'email' => $validado['email'] ?? null,
            'telefono1' => $validado['telefono_1'] ?? null,
            'telefono2' => $validado['telefono_2'] ?? null,
        ];
    }

    /** ID manual (integer asignado por la app, no identity, según el DDL). */
    private function siguienteId(): int
    {
        return (int) (DB::table(Schema::t('cliente'))->max('id') ?? 0) + 1;
    }

    private function aArray(?object $cliente): array
    {
        if ($cliente === null) {
            return [];
        }

        return [
            'id' => (int) $cliente->id,
            'razon_social' => (string) $cliente->razon_social,
            'tipo_documento_id' => (int) $cliente->tipo_documento_id,
            'tipo_documento' => (string) $cliente->tipo_documento,
            'numero_documento' => (string) $cliente->numero_documento,
            'tipo_cliente_id' => (int) $cliente->tipo_cliente_id,
            'tipo_cliente' => (string) $cliente->tipo_cliente,
            'direccion' => $cliente->direccion,
            'email' => $cliente->email,
            'telefono_1' => $cliente->telefono_1,
            'telefono_2' => $cliente->telefono_2,
        ];
    }
}
