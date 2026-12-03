<?php

namespace App\Http\Controllers;

use App\Support\Schema;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

/**
 * Contabilidad del contador — datos REALES del módulo contable.
 *
 * Lectura: vistas vw_libro_diario, vw_libro_mayor, vw_balance_comprobacion,
 *           vw_estado_resultados, vw_balance_general, vw_resumen_periodos
 *           y las vistas de gráficos (11_vistas_graficos.sql).
 * Escritura: altas/ediciones/bajas de plan de cuentas, apertura y cierre de
 *            periodos (sp_cerrar_periodo) y comprobantes con asientos que
 *            se contabilizan (sp_contabilizar_asiento) o anulan
 *            (sp_anular_comprobante). La partida doble se valida en PHP
 *            antes de insertar y el SP revalida al contabilizar.
 */
class ContabilidadController extends Controller
{
    /* ===================================================================== */
    /* Alcance                                                               */
    /* ===================================================================== */

    /** Empresas activas del usuario autenticado. */
    private function empresaIds(object $usuario): array
    {
        $s = Schema::activo();

        return DB::table("{$s}.usuario_empresa")
            ->where('usuario_id', $usuario->id)
            ->where('activo', true)
            ->pluck('empresa_id')
            ->all();
    }

    /** Empresa principal (para escrituras). */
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

    /** Traduce una excepción de BD a mensaje legible (HTTP 422). */
    private function errorBd(\Throwable $excepcion): JsonResponse
    {
        $mensaje = $excepcion->getMessage();
        $detalle = method_exists($excepcion, 'getPrevious')
            && $excepcion->getPrevious() instanceof \PDOException
            ? $excepcion->getPrevious()->getMessage()
            : $mensaje;

        if (preg_match('/\b([^\n]{10,300})(?=\s+in connection|CONTEXT|\n|$)/u', $detalle, $m)) {
            $mensaje = trim($m[1]);
        }

        return response()->json(['message' => $mensaje], 422);
    }

    /* ===================================================================== */
    /* PLAN DE CUENTAS (lectura)                                             */
    /* ===================================================================== */

    /** GET /contabilidad/plan-cuentas — árbol de cuentas + saldos del libro. */
    public function planCuentas(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $ids = $this->empresaIds($request->attributes->get('visualgas_usuario'));

        $cuentas = DB::table("{$s}.plan_cuentas as pc")
            ->whereIn('pc.empresa_id', $ids)
            ->leftJoin("{$s}.vw_libro_contable_saldos as sd", function ($j) use ($ids) {
                $j->on('sd.cuenta_id', '=', 'pc.cuenta_id')
                  ->whereIn('sd.empresa_id', $ids);
            })
            ->leftJoin("{$s}.plan_cuentas as pp", 'pp.cuenta_id', '=', 'pc.cuenta_padre_id')
            ->orderBy('pc.codigo')
            ->get([
                'pc.cuenta_id', 'pc.cuenta_padre_id', 'pc.codigo',
                'pp.codigo as codigo_padre', 'pc.nombre', 'pc.descripcion',
                'pc.tipo_cuenta', 'pc.naturaleza', 'pc.nivel',
                'pc.permite_movimientos', 'pc.estado',
                'sd.total_debe', 'sd.total_haber', 'sd.saldo',
            ])
            ->all();

        $totales = [];
        foreach ($cuentas as $c) {
            if ($c->saldo === null) {
                continue;
            }
            $totales[$c->tipo_cuenta] = ($totales[$c->tipo_cuenta] ?? 0) + (float) $c->saldo;
        }

        return response()->json([
            'cuentas' => $cuentas,
            'totales' => $totales,
        ]);
    }

    /* ===================================================================== */
    /* PLAN DE CUENTAS (escritura)                                           */
    /* ===================================================================== */

    /** POST /contabilidad/plan-cuentas — adicionar cuenta al plan. */
    public function crearCuenta(Request $request): JsonResponse
    {
        $usuario = $request->attributes->get('visualgas_usuario');
        $validado = Validator::make($request->all(), [
            'codigo' => ['required', 'string', 'max:30', 'regex:/^[0-9]([0-9-])*$/u'],
            'nombre' => ['required', 'string', 'max:120'],
            'descripcion' => ['nullable', 'string', 'max:255'],
            'cuenta_padre_id' => ['nullable', 'integer'],
            'tipo_cuenta' => ['nullable', 'in:ACTIVO,PASIVO,PATRIMONIO,INGRESO,GASTO'],
            'permite_movimientos' => ['nullable', 'boolean'],
        ])->validated();

        $s = Schema::activo();
        $empresaId = $this->empresaPrincipalId($usuario);

        try {
            return DB::transaction(function () use ($validado, $s, $empresaId, $request) {
                $codigo = mb_strtoupper(trim($validado['codigo']));
                $padreId = $validado['cuenta_padre_id'] ?? null;

                if (DB::table("{$s}.plan_cuentas")->where('empresa_id', $empresaId)->where('codigo', $codigo)->exists()) {
                    return response()->json(['message' => 'Ya existe una cuenta con ese código en la empresa.'], 409);
                }

                if ($padreId !== null) {
                    $padre = DB::table("{$s}.plan_cuentas")
                        ->where('cuenta_id', $padreId)
                        ->where('empresa_id', $empresaId)
                        ->first(['cuenta_id', 'codigo', 'tipo_cuenta', 'naturaleza', 'nivel', 'permite_movimientos']);

                    if ($padre === null) {
                        return response()->json(['message' => 'La cuenta padre indicada no existe en la empresa.'], 422);
                    }
                    if ($padre->permite_movimientos) {
                        return response()->json(['message' => 'La cuenta padre debe ser una cuenta agrupadora (sin movimientos).'], 422);
                    }
                    if (!str_starts_with($codigo, $padre->codigo.'-')) {
                        return response()->json(['message' => 'El código de la cuenta debe iniciar con el código del padre ("'.$padre->codigo.'-").'], 422);
                    }

                    $nivel = (int) $padre->nivel + 1;
                    $tipo = $padre->tipo_cuenta;
                    $naturaleza = $padre->naturaleza;
                    $permite = (bool) ($validado['permite_movimientos'] ?? true);
                } else {
                    $tipo = $validado['tipo_cuenta'] ?? null;
                    if ($tipo === null) {
                        return response()->json(['message' => 'Las cuentas de nivel 1 requieren tipo de cuenta.'], 422);
                    }
                    $naturaleza = in_array($tipo, ['ACTIVO', 'GASTO'], true) ? 'DEUDORA' : 'ACREEDORA';
                    $nivel = 1;
                    $permite = false;
                }

                $config = DB::table("{$s}.configuracion_contable")
                    ->where('empresa_id', $empresaId)
                    ->first(['niveles', 'patron']);
                if ($config !== null) {
                    if ($nivel > (int) $config->niveles) {
                        return response()->json([
                            'message' => 'El plan configurado admite '.$config->niveles.' niveles (patrón '.$config->patron.').',
                        ], 422);
                    }
                    if (count(explode('-', $codigo)) !== $nivel) {
                        return response()->json([
                            'message' => 'El código debe tener '.$nivel.' segmento(s) separados por guion para el nivel actual (patrón '.$config->patron.').',
                        ], 422);
                    }
                }

                $id = DB::table("{$s}.plan_cuentas")->insertGetId([
                    'empresa_id' => $empresaId,
                    'cuenta_padre_id' => $padreId,
                    'codigo' => $codigo,
                    'nombre' => trim($validado['nombre']),
                    'descripcion' => $validado['descripcion'] ?? null,
                    'tipo_cuenta' => $tipo,
                    'naturaleza' => $naturaleza,
                    'nivel' => $nivel,
                    'permite_movimientos' => $permite,
                    'estado' => 'ACTIVA',
                ], 'cuenta_id');

                return response()->json([
                    'message' => 'Cuenta creada correctamente.',
                    'cuenta_id' => (int) $id,
                ], 201);
            }, 3);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }

    /** PUT /contabilidad/plan-cuentas/{id} — editar datos de la cuenta. */
    public function editarCuenta(Request $request, int $id): JsonResponse
    {
        $usuario = $request->attributes->get('visualgas_usuario');
        $validado = Validator::make($request->all(), [
            'nombre' => ['required', 'string', 'max:120'],
            'descripcion' => ['nullable', 'string', 'max:255'],
            'estado' => ['nullable', 'in:ACTIVA,INACTIVA'],
        ])->validated();

        $s = Schema::activo();
        $ids = $this->empresaIds($usuario);

        $cuenta = DB::table("{$s}.plan_cuentas")
            ->whereIn('empresa_id', $ids)
            ->where('cuenta_id', $id)
            ->first(['cuenta_id', 'nivel', 'permite_movimientos']);

        if ($cuenta === null) {
            return response()->json(['message' => 'Cuenta no encontrada.'], 404);
        }

        $cambios = [
            'nombre' => trim($validado['nombre']),
            'descripcion' => $validado['descripcion'] ?? null,
        ];
        if (array_key_exists('estado', $validado) && $validado['estado'] !== null) {
            $cambios['estado'] = $validado['estado'];
        }

        try {
            DB::table("{$s}.plan_cuentas")->where('cuenta_id', $id)->update($cambios);

            return response()->json(['message' => 'Cuenta actualizada correctamente.']);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }

    /** DELETE /contabilidad/plan-cuentas/{id} — dar de baja (estado INACTIVA). */
    public function darDeBajaCuenta(int $id): JsonResponse
    {
        $usuario = request()->attributes->get('visualgas_usuario');
        $s = Schema::activo();
        $ids = $this->empresaIds($usuario);

        $cuenta = DB::table("{$s}.plan_cuentas")
            ->whereIn('empresa_id', $ids)
            ->where('cuenta_id', $id)
            ->first(['cuenta_id', 'codigo', 'nombre', 'nivel']);

        if ($cuenta === null) {
            return response()->json(['message' => 'Cuenta no encontrada.'], 404);
        }
        if ((int) $cuenta->nivel === 1) {
            return response()->json(['message' => 'Las cuentas de nivel 1 (agrupadoras mayores) no se dan de baja.'], 422);
        }
        $hijos = DB::table("{$s}.plan_cuentas")
            ->where('cuenta_padre_id', $id)
            ->where('estado', 'ACTIVA')
            ->count();
        if ($hijos > 0) {
            return response()->json(['message' => 'La cuenta tiene '.$hijos.' subcuenta(s) activa(s): da de baja primero las subcuentas.'], 422);
        }
        $movimientos = DB::table("{$s}.detalle_asientos_contables")->where('cuenta_id', $id)->count();
        if ($movimientos > 0) {
            return response()->json(['message' => 'La cuenta tiene movimientos contables y no puede darse de baja.'], 409);
        }

        try {
            DB::table("{$s}.plan_cuentas")->where('cuenta_id', $id)->update(['estado' => 'INACTIVA']);

            return response()->json(['message' => 'Cuenta dada de baja correctamente.']);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }

    /* ===================================================================== */
    /* CONFIGURACIÓN CONTABLE (niveles de codificación)                      */
    /* ===================================================================== */

    private const PATRONES = [
        2 => 'x-xx',
        3 => 'x-x-xx',
        4 => 'x-x-x-xxxx',
        5 => 'x-x-x-xx-xxx',
        6 => 'x-x-x-xx-xxx-xxxx',
    ];

    /** GET /contabilidad/configuracion — niveles actuales + ejemplos. */
    public function configuracion(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $empresaId = $this->empresaPrincipalId($request->attributes->get('visualgas_usuario'));

        $fila = DB::table("{$s}.configuracion_contable")
            ->where('empresa_id', $empresaId)
            ->first(['niveles', 'patron', 'actualizado_en']);

        $niveles = $fila ? (int) $fila->niveles : 4;

        return response()->json([
            'empresa_id' => $empresaId,
            'niveles' => $niveles,
            'patron' => $fila ? (string) $fila->patron : self::PATRONES[$niveles],
            'definido' => $fila !== null,
            'actualizado_en' => $fila?->actualizado_en,
            'patrones' => collect(self::PATRONES)->map(fn ($patron, $nivel) => [
                'niveles' => $nivel,
                'patron' => $patron,
            ])->values()->all(),
        ]);
    }

    /** PUT /contabilidad/configuracion — fija niveles para NUEVAS cuentas. */
    public function actualizarConfiguracion(Request $request): JsonResponse
    {
        $validado = Validator::make($request->all(), [
            'niveles' => ['required', 'integer', 'min:2', 'max:6'],
        ], [
            'niveles.min' => 'La contabilidad debe tener al menos 2 niveles.',
            'niveles.max' => 'La contabilidad admite como máximo 6 niveles.',
        ])->validated();

        $s = Schema::activo();
        $empresaId = $this->empresaPrincipalId($request->attributes->get('visualgas_usuario'));
        $niveles = (int) $validado['niveles'];
        $patron = self::PATRONES[$niveles];

        try {
            DB::table("{$s}.configuracion_contable")->updateOrInsert(
                ['empresa_id' => $empresaId],
                ['niveles' => $niveles, 'patron' => $patron, 'actualizado_en' => now()],
            );

            return response()->json([
                'message' => 'Niveles contables actualizados: '.$patron.'. Se aplicará a las cuentas nuevas; las existentes no se modifican.',
                'niveles' => $niveles,
                'patron' => $patron,
            ]);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }

    /* ===================================================================== */
    /* PERIODOS (escritura)                                                  */
    /* ===================================================================== */

    /** POST /contabilidad/periodos — abrir un periodo contable. */
    public function crearPeriodo(Request $request): JsonResponse
    {
        $usuario = $request->attributes->get('visualgas_usuario');
        $validado = Validator::make($request->all(), [
            'nombre' => ['required', 'string', 'max:60'],
            'fecha_inicio' => ['required', 'date'],
            'fecha_fin' => ['required', 'date', 'after:fecha_inicio'],
        ])->validated();

        $s = Schema::activo();
        $empresaId = $this->empresaPrincipalId($usuario);

        try {
            $id = DB::table("{$s}.periodos_contables")->insertGetId([
                'empresa_id' => $empresaId,
                'nombre' => trim($validado['nombre']),
                'fecha_inicio' => $validado['fecha_inicio'],
                'fecha_fin' => $validado['fecha_fin'],
                'estado' => 'ABIERTO',
            ], 'periodo_id');

            return response()->json([
                'message' => 'Periodo abierto correctamente.',
                'periodo_id' => (int) $id,
            ], 201);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }

    /** POST /contabilidad/periodos/{id}/cerrar — cierre via sp_cerrar_periodo. */
    public function cerrarPeriodo(int $id): JsonResponse
    {
        $usuario = request()->attributes->get('visualgas_usuario');
        $s = Schema::activo();

        $periodo = DB::table("{$s}.periodos_contables")
            ->whereIn('empresa_id', $this->empresaIds($usuario))
            ->where('periodo_id', $id)
            ->first(['periodo_id', 'nombre', 'estado']);

        if ($periodo === null) {
            return response()->json(['message' => 'Periodo no encontrado.'], 404);
        }

        try {
            DB::statement('CALL test.sp_cerrar_periodo(?)', [$id]);

            return response()->json(['message' => 'Periodo cerrado correctamente.']);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }

    /* ===================================================================== */
    /* COMPROBANTES                                                          */
    /* ===================================================================== */

    /** GET /contabilidad/comprobantes — listado con totales y estado. */
    public function comprobantes(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $ids = $this->empresaIds($request->attributes->get('visualgas_usuario'));

        $modo = (string) $request->query('modo', 'palabra');
        $q = trim((string) $request->query('q', ''));
        $cuentaId = $request->integer('cuenta_id');

        $consulta = DB::table("{$s}.comprobantes as cmp")
            ->whereIn('cmp.empresa_id', $ids);

        if ($q !== '' && $modo === 'numero') {
            $consulta->where('cmp.numero', 'ilike', '%'.$q.'%');
        } elseif ($q !== '' && $modo === 'palabra') {
            $consulta->where(function ($w) use ($q) {
                $w->where('cmp.glosa', 'ilike', '%'.$q.'%')
                  ->orWhere('cmp.numero', 'ilike', '%'.$q.'%');
            });
        }

        if ($modo === 'capitulo' && $cuentaId > 0) {
            $codigo = DB::table("{$s}.plan_cuentas")
                ->whereIn('empresa_id', $ids)
                ->where('cuenta_id', $cuentaId)
                ->value('codigo');

            if ($codigo !== null) {
                $consulta->whereExists(function ($sub) use ($s, $codigo) {
                    $sub->select(DB::raw(1))
                        ->from("{$s}.asientos_contables as a")
                        ->join("{$s}.detalle_asientos_contables as d", 'd.asiento_id', '=', 'a.asiento_id')
                        ->join("{$s}.plan_cuentas as pc", 'pc.cuenta_id', '=', 'd.cuenta_id')
                        ->whereColumn('a.comprobante_id', 'cmp.comprobante_id')
                        ->where(function ($w) use ($codigo) {
                            $w->where('pc.codigo', $codigo)
                              ->orWhere('pc.codigo', 'like', $codigo.'-%');
                        });
                });
            } else {
                $consulta->whereRaw('1 = 0');
            }
        }

        $filas = $consulta
            ->join("{$s}.tipos_comprobantes as tc", 'tc.tipo_comprobante_id', '=', 'cmp.tipo_comprobante_id')
            ->join("{$s}.periodos_contables as pco", 'pco.periodo_id', '=', 'cmp.periodo_id')
            ->leftJoin("{$s}.usuarios as u", 'u.id', '=', 'cmp.usuario_id')
            ->orderByDesc('cmp.fecha')
            ->orderByDesc('cmp.comprobante_id')
            ->limit(200)
            ->get([
                'cmp.comprobante_id', 'cmp.numero', 'cmp.fecha', 'cmp.glosa', 'cmp.estado',
                'cmp.motivo_anulacion', 'tc.codigo AS tipo_codigo', 'tc.nombre AS tipo_nombre',
                'pco.nombre AS periodo_nombre', 'u.nombre_completo AS usuario',
                DB::raw("(SELECT COALESCE(SUM(d.debe), 0) FROM {$s}.detalle_asientos_contables d
                          JOIN {$s}.asientos_contables a ON a.asiento_id = d.asiento_id
                          WHERE a.comprobante_id = cmp.comprobante_id) AS total_debe"),
                DB::raw("(SELECT COALESCE(SUM(d.haber), 0) FROM {$s}.detalle_asientos_contables d
                          JOIN {$s}.asientos_contables a ON a.asiento_id = d.asiento_id
                          WHERE a.comprobante_id = cmp.comprobante_id) AS total_haber"),
            ])->all();

        $tipos = DB::table("{$s}.tipos_comprobantes")
            ->whereIn('empresa_id', $ids)
            ->orderBy('codigo')
            ->get(['tipo_comprobante_id', 'codigo', 'nombre'])
            ->all();

        return response()->json([
            'comprobantes' => $filas,
            'tipos' => $tipos,
            'resumen' => [
                'total' => count($filas),
                'borrador' => count(array_filter($filas, static fn ($f) => $f->estado === 'BORRADOR')),
                'contabilizado' => count(array_filter($filas, static fn ($f) => $f->estado === 'CONTABILIZADO')),
                'anulado' => count(array_filter($filas, static fn ($f) => $f->estado === 'ANULADO')),
            ],
        ]);
    }

    /** GET /contabilidad/comprobantes/{id} — encabezado + líneas del asiento. */
    public function detalleComprobante(int $id): JsonResponse
    {
        $s = Schema::activo();
        $ids = $this->empresaIds(request()->attributes->get('visualgas_usuario'));

        $cmp = DB::table("{$s}.comprobantes as cmp")
            ->whereIn('cmp.empresa_id', $ids)
            ->where('cmp.comprobante_id', $id)
            ->first([
                'cmp.comprobante_id', 'cmp.numero', 'cmp.fecha', 'cmp.glosa', 'cmp.estado',
                'cmp.tipo_comprobante_id', 'cmp.periodo_id', 'cmp.motivo_anulacion',
            ]);

        if ($cmp === null) {
            return response()->json(['message' => 'Comprobante no encontrado.'], 404);
        }

        $asiento = DB::table("{$s}.asientos_contables")
            ->where('comprobante_id', $id)
            ->first(['asiento_id', 'descripcion']);

        $lineas = [];
        if ($asiento !== null) {
            $lineas = DB::table("{$s}.detalle_asientos_contables as d")
                ->join("{$s}.plan_cuentas as pc", 'pc.cuenta_id', '=', 'd.cuenta_id')
                ->where('d.asiento_id', $asiento->asiento_id)
                ->orderBy('d.numero_linea')
                ->get([
                    'd.cuenta_id', 'pc.codigo', 'pc.nombre', 'd.numero_linea',
                    'd.descripcion', 'd.debe', 'd.haber',
                ])->all();
        }

        return response()->json([
            'comprobante' => $cmp,
            'descripcion_asiento' => $asiento?->descripcion,
            'lineas' => $lineas,
        ]);
    }

    /** PUT /contabilidad/comprobantes/{id} — editar BORRADOR (encabezado + líneas). */
    public function editarComprobante(Request $request, int $id): JsonResponse
    {
        $validado = Validator::make($request->all(), [
            'tipo_comprobante_id' => ['required', 'integer'],
            'numero' => ['required', 'string', 'max:30'],
            'fecha' => ['required', 'date'],
            'glosa' => ['required', 'string', 'max:255'],
            'descripcion_asiento' => ['nullable', 'string', 'max:255'],
            'lineas' => ['required', 'array', 'min:2'],
            'lineas.*.cuenta_id' => ['required', 'integer'],
            'lineas.*.numero_linea' => ['required', 'integer', 'min:1'],
            'lineas.*.descripcion' => ['nullable', 'string', 'max:255'],
            'lineas.*.debe' => ['nullable', 'numeric', 'min:0'],
            'lineas.*.haber' => ['nullable', 'numeric', 'min:0'],
        ])->validated();

        $s = Schema::activo();
        $usuario = $request->attributes->get('visualgas_usuario');
        $empresaId = $this->empresaPrincipalId($usuario);

        $comprobante = DB::table("{$s}.comprobantes")
            ->where('empresa_id', $empresaId)
            ->where('comprobante_id', $id)
            ->first(['comprobante_id', 'numero', 'estado']);
        if ($comprobante === null) {
            return response()->json(['message' => 'Comprobante no encontrado.'], 404);
        }
        if ($comprobante->estado !== 'BORRADOR') {
            return response()->json(['message' => 'Solo se editan comprobantes en BORRADOR (estado actual: '.$comprobante->estado.').'], 422);
        }

        $totalDebe = 0.0;
        $totalHaber = 0.0;
        $lineas = [];
        foreach ($validado['lineas'] as $fila) {
            $debe = round((float) ($fila['debe'] ?? 0), 2);
            $haber = round((float) ($fila['haber'] ?? 0), 2);
            if ($debe <= 0 && $haber <= 0) {
                return response()->json(['message' => 'Cada línea del asiento debe tener un monto en el DEBE o en el HABER.'], 422);
            }
            if ($debe > 0 && $haber > 0) {
                return response()->json(['message' => 'Cada línea solo puede llevar monto en un lado (debe o haber), no en ambos.'], 422);
            }
            $totalDebe += $debe;
            $totalHaber += $haber;
            $lineas[] = [
                'cuenta_id' => (int) $fila['cuenta_id'],
                'numero_linea' => (int) $fila['numero_linea'],
                'descripcion' => $fila['descripcion'] ?? null,
                'debe' => $debe,
                'haber' => $haber,
            ];
        }
        if (abs($totalDebe - $totalHaber) > 0.005) {
            return response()->json(['message' => 'La partida doble no cuadra: DEBE Bs '.number_format($totalDebe, 2).' ≠ HABER Bs '.number_format($totalHaber, 2).'.'], 422);
        }
        if ($totalDebe <= 0) {
            return response()->json(['message' => 'El asiento no puede ser por monto cero.'], 422);
        }

        $cuentasId = array_column($lineas, 'cuenta_id');
        $cuentasValidas = DB::table("{$s}.plan_cuentas")
            ->where('empresa_id', $empresaId)
            ->where('estado', 'ACTIVA')
            ->where('permite_movimientos', true)
            ->whereIn('cuenta_id', $cuentasId)
            ->count('cuenta_id');
        if ($cuentasValidas !== count(array_unique($cuentasId))) {
            return response()->json(['message' => 'Todas las cuentas deben existir, estar ACTIVAS y permitir movimientos.'], 422);
        }

        $tipo = DB::table("{$s}.tipos_comprobantes")
            ->where('empresa_id', $empresaId)
            ->where('tipo_comprobante_id', $validado['tipo_comprobante_id'])
            ->first(['tipo_comprobante_id', 'codigo']);
        if ($tipo === null) {
            return response()->json(['message' => 'El tipo de comprobante indicado no existe en la empresa.'], 422);
        }

        $numero = trim($validado['numero']);
        if (DB::table("{$s}.comprobantes")
            ->where('empresa_id', $empresaId)
            ->where('tipo_comprobante_id', $tipo->tipo_comprobante_id)
            ->where('numero', $numero)
            ->where('comprobante_id', '!=', $id)
            ->exists()) {
            return response()->json(['message' => 'Ya existe un comprobante '.$tipo->codigo.' con el número '.$numero.' en la empresa.'], 409);
        }

        $periodo = DB::table("{$s}.periodos_contables")
            ->where('empresa_id', $empresaId)
            ->where('estado', 'ABIERTO')
            ->where('fecha_inicio', '<=', $validado['fecha'])
            ->where('fecha_fin', '>=', $validado['fecha'])
            ->first(['periodo_id']);
        if ($periodo === null) {
            return response()->json(['message' => 'No existe un periodo ABIERTO que contenga la fecha del comprobante.'], 422);
        }

        $asiento = DB::table("{$s}.asientos_contables")
            ->where('comprobante_id', $id)
            ->first(['asiento_id']);
        if ($asiento === null) {
            return response()->json(['message' => 'El comprobante no tiene asiento asociado.'], 422);
        }

        try {
            DB::transaction(function () use ($s, $empresaId, $id, $asiento, $tipo, $validado, $periodo, $numero, $lineas) {
                DB::table("{$s}.comprobantes")->where('comprobante_id', $id)->update([
                    'periodo_id' => $periodo->periodo_id,
                    'tipo_comprobante_id' => $tipo->tipo_comprobante_id,
                    'numero' => $numero,
                    'fecha' => $validado['fecha'],
                    'glosa' => trim($validado['glosa']),
                ]);

                DB::table("{$s}.asientos_contables")->where('asiento_id', $asiento->asiento_id)->update([
                    'fecha' => $validado['fecha'],
                    'descripcion' => $validado['descripcion_asiento'] ?? $validado['glosa'],
                ]);

                DB::table("{$s}.detalle_asientos_contables")
                    ->where('asiento_id', $asiento->asiento_id)
                    ->delete();

                foreach ($lineas as $linea) {
                    DB::table("{$s}.detalle_asientos_contables")->insert([
                        'asiento_id' => $asiento->asiento_id,
                        'empresa_id' => $empresaId,
                        'cuenta_id' => $linea['cuenta_id'],
                        'numero_linea' => $linea['numero_linea'],
                        'descripcion' => $linea['descripcion'],
                        'debe' => $linea['debe'],
                        'haber' => $linea['haber'],
                    ]);
                }
            }, 3);

            return response()->json(['message' => 'Comprobante '.$numero.' actualizado correctamente.']);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }

    /** POST /contabilidad/comprobantes — registrar comprobante BORRADOR con asiento. */
    public function crearComprobante(Request $request): JsonResponse
    {
        $usuario = $request->attributes->get('visualgas_usuario');
        $validado = Validator::make($request->all(), [
            'tipo_comprobante_id' => ['required', 'integer'],
            'numero' => ['required', 'string', 'max:30'],
            'fecha' => ['required', 'date'],
            'glosa' => ['required', 'string', 'max:255'],
            'descripcion_asiento' => ['nullable', 'string', 'max:255'],
            'lineas' => ['required', 'array', 'min:2'],
            'lineas.*.cuenta_id' => ['required', 'integer'],
            'lineas.*.numero_linea' => ['required', 'integer', 'min:1'],
            'lineas.*.descripcion' => ['nullable', 'string', 'max:255'],
            'lineas.*.debe' => ['nullable', 'numeric', 'min:0'],
            'lineas.*.haber' => ['nullable', 'numeric', 'min:0'],
        ])->validated();

        $s = Schema::activo();
        $empresaId = $this->empresaPrincipalId($usuario);

        /* Normalizar y validar las líneas ANTES de escribir. */
        $totalDebe = 0.0;
        $totalHaber = 0.0;
        $lineas = [];
        foreach ($validado['lineas'] as $fila) {
            $debe = round((float) ($fila['debe'] ?? 0), 2);
            $haber = round((float) ($fila['haber'] ?? 0), 2);
            if ($debe <= 0 && $haber <= 0) {
                return response()->json(['message' => 'Cada línea del asiento debe tener un monto en el DEBE o en el HABER.'], 422);
            }
            if ($debe > 0 && $haber > 0) {
                return response()->json(['message' => 'Cada línea solo puede llevar monto en un lado (debe o haber), no en ambos.'], 422);
            }
            $totalDebe += $debe;
            $totalHaber += $haber;
            $lineas[] = [
                'cuenta_id' => (int) $fila['cuenta_id'],
                'numero_linea' => (int) $fila['numero_linea'],
                'descripcion' => $fila['descripcion'] ?? null,
                'debe' => $debe,
                'haber' => $haber,
            ];
        }
        if (abs($totalDebe - $totalHaber) > 0.005) {
            return response()->json(['message' => 'La partida doble no cuadra: DEBE Bs '.number_format($totalDebe, 2).' ≠ HABER Bs '.number_format($totalHaber, 2).'.'], 422);
        }
        if ($totalDebe <= 0) {
            return response()->json(['message' => 'El asiento no puede ser por monto cero.'], 422);
        }

        /* Cuentas válidas: de la empresa, activas y con movimientos. */
        $cuentasId = array_column($lineas, 'cuenta_id');
        $cuentasValidas = DB::table("{$s}.plan_cuentas")
            ->where('empresa_id', $empresaId)
            ->where('estado', 'ACTIVA')
            ->where('permite_movimientos', true)
            ->whereIn('cuenta_id', $cuentasId)
            ->count('cuenta_id');
        if ($cuentasValidas !== count(array_unique($cuentasId))) {
            return response()->json(['message' => 'Todas las cuentas deben existir, estar ACTIVAS y permitir movimientos.'], 422);
        }

        /* El tipo pertenece a la empresa y el número no se repite. */
        $tipo = DB::table("{$s}.tipos_comprobantes")
            ->where('empresa_id', $empresaId)
            ->where('tipo_comprobante_id', $validado['tipo_comprobante_id'])
            ->first(['tipo_comprobante_id', 'codigo']);
        if ($tipo === null) {
            return response()->json(['message' => 'El tipo de comprobante indicado no existe en la empresa.'], 422);
        }
        $numero = trim($validado['numero']);
        if (DB::table("{$s}.comprobantes")
            ->where('empresa_id', $empresaId)
            ->where('tipo_comprobante_id', $tipo->tipo_comprobante_id)
            ->where('numero', $numero)
            ->exists()) {
            return response()->json(['message' => 'Ya existe un comprobante '.$tipo->codigo.' con el número '.$numero.' en la empresa.'], 409);
        }

        /* El comprobante cae en un periodo ABIERTO de la empresa. */
        $periodo = DB::table("{$s}.periodos_contables")
            ->where('empresa_id', $empresaId)
            ->where('estado', 'ABIERTO')
            ->where('fecha_inicio', '<=', $validado['fecha'])
            ->where('fecha_fin', '>=', $validado['fecha'])
            ->first(['periodo_id', 'nombre']);
        if ($periodo === null) {
            return response()->json(['message' => 'No existe un periodo ABIERTO que contenga la fecha del comprobante.'], 422);
        }

        try {
            DB::transaction(function () use ($s, $empresaId, $tipo, $validado, $periodo, $usuario, $numero, $lineas) {
                $cmpId = DB::table("{$s}.comprobantes")->insertGetId([
                    'empresa_id' => $empresaId,
                    'periodo_id' => $periodo->periodo_id,
                    'tipo_comprobante_id' => $tipo->tipo_comprobante_id,
                    'numero' => $numero,
                    'fecha' => $validado['fecha'],
                    'glosa' => trim($validado['glosa']),
                    'estado' => 'BORRADOR',
                    'usuario_id' => $usuario->id,
                ], 'comprobante_id');

                $asiId = DB::table("{$s}.asientos_contables")->insertGetId([
                    'empresa_id' => $empresaId,
                    'comprobante_id' => $cmpId,
                    'fecha' => $validado['fecha'],
                    'descripcion' => $validado['descripcion_asiento'] ?? $validado['glosa'],
                    'estado' => 'BORRADOR',
                ], 'asiento_id');

                foreach ($lineas as $linea) {
                    DB::table("{$s}.detalle_asientos_contables")->insert([
                        'asiento_id' => $asiId,
                        'empresa_id' => $empresaId,
                        'cuenta_id' => $linea['cuenta_id'],
                        'numero_linea' => $linea['numero_linea'],
                        'descripcion' => $linea['descripcion'],
                        'debe' => $linea['debe'],
                        'haber' => $linea['haber'],
                    ]);
                }
            }, 3);

            return response()->json([
                'message' => 'Comprobante '.$numero.' registrado como BORRADOR.',
            ], 201);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }

    /** POST /contabilidad/comprobantes/{id}/contabilizar — BORRADOR → CONTABILIZADO. */
    public function contabilizarComprobante(int $id): JsonResponse
    {
        $usuario = request()->attributes->get('visualgas_usuario');
        $s = Schema::activo();

        $comprobante = DB::table("{$s}.comprobantes")
            ->whereIn('empresa_id', $this->empresaIds($usuario))
            ->where('comprobante_id', $id)
            ->first(['comprobante_id', 'numero', 'estado']);

        if ($comprobante === null) {
            return response()->json(['message' => 'Comprobante no encontrado.'], 404);
        }
        if ($comprobante->estado !== 'BORRADOR') {
            return response()->json(['message' => 'Solo se contabilizan comprobantes en BORRADOR (estado actual: '.$comprobante->estado.').'], 422);
        }

        try {
            DB::statement('CALL test.sp_contabilizar_asiento(?)', [$id]);

            return response()->json(['message' => 'Comprobante '.$comprobante->numero.' contabilizado: partida doble verificada.']);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }

    /** POST /contabilidad/comprobantes/{id}/anular — CONTABILIZADO → ANULADO. */
    public function anularComprobante(Request $request, int $id): JsonResponse
    {
        $usuario = $request->attributes->get('visualgas_usuario');
        $validado = Validator::make($request->all(), [
            'motivo' => ['required', 'string', 'min:10', 'max:300'],
        ])->validated();

        $s = Schema::activo();

        $comprobante = DB::table("{$s}.comprobantes")
            ->whereIn('empresa_id', $this->empresaIds($usuario))
            ->where('comprobante_id', $id)
            ->first(['comprobante_id', 'numero', 'estado']);

        if ($comprobante === null) {
            return response()->json(['message' => 'Comprobante no encontrado.'], 404);
        }
        if ($comprobante->estado !== 'CONTABILIZADO') {
            return response()->json(['message' => 'Solo se anulan comprobantes CONTABILIZADOS (estado actual: '.$comprobante->estado.').'], 422);
        }

        try {
            DB::statement('CALL test.sp_anular_comprobante(?, ?, ?)', [
                $id, $usuario->id, trim($validado['motivo']),
            ]);

            return response()->json(['message' => 'Comprobante '.$comprobante->numero.' anulado correctamente.']);
        } catch (\Illuminate\Database\QueryException $excepcion) {
            return $this->errorBd($excepcion);
        }
    }

    /* ===================================================================== */
    /* LIBRO (lectura)                                                       */
    /* ===================================================================== */

    /** GET /contabilidad/libro — libro diario (últimos movimientos) + mayor. */
    public function libro(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $ids = $this->empresaIds($request->attributes->get('visualgas_usuario'));

        $diario = DB::table("{$s}.vw_libro_diario")
            ->whereIn('empresa_id', $ids)
            ->orderByDesc('fecha_comprobante')
            ->orderByDesc('comprobante_id')
            ->limit(100)
            ->get([
                'empresa_id', 'comprobante_id', 'numero_comprobante',
                'tipo_comprobante', 'fecha_comprobante', 'glosa_comprobante',
                'periodo_nombre', 'cuenta_codigo', 'cuenta_nombre',
                'numero_linea', 'descripcion_linea', 'debe', 'haber',
            ])
            ->all();

        $mayor = DB::table("{$s}.vw_libro_mayor")
            ->whereIn('empresa_id', $ids)
            ->orderBy('cuenta_codigo')
            ->get([
                'empresa_id', 'cuenta_codigo', 'cuenta_nombre', 'tipo_cuenta',
                'naturaleza', 'total_debe', 'total_haber', 'saldo',
            ])
            ->all();

        return response()->json([
            'diario' => $diario,
            'mayor' => $mayor,
            'libros' => [
                ['codigo' => 'DIARIO', 'titulo' => 'Libro Diario', 'detalle' => 'Movimientos ordenados cronológicamente'],
                ['codigo' => 'MAYOR',  'titulo' => 'Libro Mayor',  'detalle' => 'Saldos por cuenta y naturaleza'],
            ],
        ]);
    }

    /* ===================================================================== */
    /* PERIODOS (lectura)                                                    */
    /* ===================================================================== */

    /** GET /contabilidad/periodos — periodos contables + resumen de cada uno. */
    public function periodos(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $ids = $this->empresaIds($request->attributes->get('visualgas_usuario'));

        $resumen = DB::table("{$s}.vw_resumen_periodos")
            ->whereIn('empresa_id', $ids)
            ->orderBy('empresa_id')
            ->orderByDesc('periodo_id')
            ->get([
                'empresa_id', 'periodo_id', 'periodo_nombre', 'periodo_estado',
                'comprobantes_contabilizados', 'lineas', 'total_debe',
                'total_haber', 'cuadratura',
            ])
            ->all();

        $periodos = DB::table("{$s}.periodos_contables as pco")
            ->whereIn('pco.empresa_id', $ids)
            ->leftJoin("{$s}.empresas as e", 'e.id', '=', 'pco.empresa_id')
            ->orderByDesc('pco.fecha_inicio')
            ->get([
                'pco.periodo_id', 'pco.empresa_id', 'e.razon_social',
                'pco.nombre', 'pco.fecha_inicio', 'pco.fecha_fin',
                'pco.estado', 'pco.fecha_cierre',
            ])
            ->all();

        $abierto = null;
        $cerrados = 0;
        foreach ($periodos as $p) {
            if ($p->estado === 'ABIERTO') {
                $abierto = $p->nombre;
            } else {
                $cerrados++;
            }
        }

        return response()->json([
            'periodos' => $periodos,
            'resumen' => ['abierto' => $abierto, 'cerrados' => $cerrados],
            'cuadratura' => $resumen,
        ]);
    }

    /* ===================================================================== */
    /* REPORTES (lectura)                                                    */
    /* ===================================================================== */

    /** GET /contabilidad/reportes — balance comprobación, resultados y general. */
    public function reportes(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $ids = $this->empresaIds($request->attributes->get('visualgas_usuario'));

        $comprobacion = DB::table("{$s}.vw_balance_comprobacion")
            ->whereIn('empresa_id', $ids)
            ->orderBy('cuenta_codigo')
            ->get(['cuenta_codigo', 'cuenta_nombre', 'naturaleza', 'total_debe', 'total_haber', 'saldo_deudor', 'saldo_acreedor'])
            ->all();

        $resultados = DB::table("{$s}.vw_estado_resultados")
            ->whereIn('empresa_id', $ids)
            ->orderBy('cuenta_codigo')
            ->get(['cuenta_codigo', 'cuenta_nombre', 'tipo_cuenta', 'monto'])
            ->all();

        $general = DB::table("{$s}.vw_balance_general")
            ->whereIn('empresa_id', $ids)
            ->orderBy('cuenta_codigo')
            ->get(['cuenta_codigo', 'cuenta_nombre', 'tipo_cuenta', 'saldo'])
            ->all();

        $resumenResultados = ['ingresos' => 0.0, 'gastos' => 0.0, 'resultado' => 0.0];
        foreach ($resultados as $r) {
            if ($r->tipo_cuenta === 'INGRESO') {
                $resumenResultados['ingresos'] += (float) $r->monto;
            } else {
                $resumenResultados['gastos'] += (float) $r->monto;
            }
        }
        $resumenResultados['resultado'] = round(
            $resumenResultados['ingresos'] - $resumenResultados['gastos'],
            2
        );

        $resumenGeneral = ['activo' => 0.0, 'pasivo' => 0.0, 'patrimonio' => 0.0];
        foreach ($general as $g) {
            $resumenGeneral[strtolower($g->tipo_cuenta)] += (float) $g->saldo;
        }

        return response()->json([
            'comprobacion' => $comprobacion,
            'resultados' => $resultados,
            'general' => $general,
            'resumen_resultados' => $resumenResultados,
            'resumen_general' => $resumenGeneral,
        ]);
    }

    /** GET /contabilidad/descarga — mismos datos de reportes, para CSV del frontend. */
    public function descarga(Request $request): JsonResponse
    {
        return $this->reportes($request);
    }

    /* ===================================================================== */
    /* GRÁFICOS (lectura)                                                    */
    /* ===================================================================== */

    /** GET /contabilidad/estadisticas — series para los gráficos. */
    public function estadisticas(Request $request): JsonResponse
    {
        $s = Schema::activo();
        $ids = $this->empresaIds($request->attributes->get('visualgas_usuario'));

        $ingresosGastos = DB::table("{$s}.vw_grafico_ingresos_gastos")
            ->whereIn('empresa_id', $ids)
            ->orderBy('mes')
            ->get(['empresa_id', 'mes', 'ingresos', 'gastos', 'resultado'])
            ->all();

        $saldos = DB::table("{$s}.vw_grafico_saldos_cuentas")
            ->whereIn('empresa_id', $ids)
            ->orderBy('tipo_cuenta')
            ->get(['empresa_id', 'tipo_cuenta', 'saldo_total'])
            ->all();

        $mayores = DB::table("{$s}.vw_grafico_cuentas_mayor_mov")
            ->whereIn('empresa_id', $ids)
            ->orderByDesc('volumen')
            ->limit(8)
            ->get(['empresa_id', 'cuenta_codigo', 'cuenta_nombre', 'tipo_cuenta', 'volumen', 'movimientos'])
            ->all();

        $evolucion = DB::table("{$s}.vw_grafico_debe_haber_evolucion")
            ->whereIn('empresa_id', $ids)
            ->orderBy('mes')
            ->get(['empresa_id', 'mes', 'total_debe', 'total_haber', 'cuadratura'])
            ->all();

        $ingresos = 0.0;
        $gastos = 0.0;
        foreach ($ingresosGastos as $f) {
            $ingresos += (float) $f->ingresos;
            $gastos += (float) $f->gastos;
        }

        return response()->json([
            'serie' => $ingresosGastos,
            'saldos_por_tipo' => $saldos,
            'mayores_saldos' => $mayores,
            'evolucion' => $evolucion,
            'resumen' => [
                'ingresos' => round($ingresos, 2),
                'gastos' => round($gastos, 2),
                'resultado' => round($ingresos - $gastos, 2),
            ],
        ]);
    }
}
