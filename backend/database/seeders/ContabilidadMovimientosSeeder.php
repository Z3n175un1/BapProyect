<?php

namespace Database\Seeders;

use App\Support\Schema;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Puebla el módulo de contabilidad con un plan de cuentas, periodos, tipos de
 * comprobante y movimientos contables reales (partida doble) para todas las
 * empresas. Es idempotente: usa numeraciones deterministas y verifica su
 * existencia antes de insertar.
 *
 * Uso: php artisan db:seed --class=ContabilidadMovimientosSeeder
 */
class ContabilidadMovimientosSeeder extends Seeder
{
    private string $s;

    /** @var array<int, array<string, int>> */
    private array $cuentas = [];

    /** @var array<int, array<string, int>> */
    private array $tipos = [];

    private const TIPOS = [
        ['INGRESO', 'Comprobante de ingreso', 'Cobros y entradas de dinero'],
        ['EGRESO', 'Comprobante de egreso', 'Pagos y salidas de dinero'],
        ['TRASPASO', 'Comprobante de traspaso', 'Traslados entre cuentas internas'],
        ['AJUSTE', 'Comprobante de ajuste', 'Ajustes y reclasificaciones'],
        ['APERTURA', 'Comprobante de apertura', 'Apertura de ejercicio contable'],
        ['CIERRE', 'Comprobante de cierre', 'Cierre de ejercicio contable'],
    ];

    private const GRUPOS = [
        ['1', 'ACTIVO', 'ACTIVO', 'DEUDORA'],
        ['2', 'PASIVO', 'PASIVO', 'ACREEDORA'],
        ['3', 'PATRIMONIO', 'PATRIMONIO', 'ACREEDORA'],
        ['4', 'INGRESOS', 'INGRESO', 'ACREEDORA'],
        ['5', 'GASTOS', 'GASTO', 'DEUDORA'],
    ];

    private const SUBGRUPOS = [
        ['1-01', 'Activo Corriente', 'ACTIVO', 'DEUDORA', '1'],
        ['1-02', 'Activo No Corriente', 'ACTIVO', 'DEUDORA', '1'],
        ['2-01', 'Pasivo Corriente', 'PASIVO', 'ACREEDORA', '2'],
        ['2-02', 'Pasivo No Corriente', 'PASIVO', 'ACREEDORA', '2'],
        ['3-01', 'Capital', 'PATRIMONIO', 'ACREEDORA', '3'],
        ['3-02', 'Resultados', 'PATRIMONIO', 'ACREEDORA', '3'],
        ['4-01', 'Ingresos Operativos', 'INGRESO', 'ACREEDORA', '4'],
        ['4-02', 'Otros Ingresos', 'INGRESO', 'ACREEDORA', '4'],
        ['5-01', 'Gastos Operativos', 'GASTO', 'DEUDORA', '5'],
        ['5-02', 'Gastos Administrativos', 'GASTO', 'DEUDORA', '5'],
    ];

    private const HOJAS = [
        ['1-01-001', 'Caja y Bancos', 'ACTIVO', 'DEUDORA', '1-01'],
        ['1-01-002', 'Cuentas por Cobrar', 'ACTIVO', 'DEUDORA', '1-01'],
        ['1-02-001', 'Equipos de Cómputo', 'ACTIVO', 'DEUDORA', '1-02'],
        ['1-02-002', 'Muebles y Enseres', 'ACTIVO', 'DEUDORA', '1-02'],
        ['2-01-001', 'Cuentas por Pagar', 'PASIVO', 'ACREEDORA', '2-01'],
        ['2-01-002', 'Impuestos por Pagar', 'PASIVO', 'ACREEDORA', '2-01'],
        ['2-01-003', 'Sueldos por Pagar', 'PASIVO', 'ACREEDORA', '2-01'],
        ['3-01-001', 'Capital Social', 'PATRIMONIO', 'ACREEDORA', '3-01'],
        ['3-02-001', 'Resultados Acumulados', 'PATRIMONIO', 'ACREEDORA', '3-02'],
        ['4-01-001', 'Ingresos por Servicios', 'INGRESO', 'ACREEDORA', '4-01'],
        ['4-02-001', 'Otros Ingresos', 'INGRESO', 'ACREEDORA', '4-02'],
        ['5-01-001', 'Sueldos y Salarios', 'GASTO', 'DEUDORA', '5-01'],
        ['5-01-002', 'Gastos de Operación', 'GASTO', 'DEUDORA', '5-01'],
        ['5-02-001', 'Servicios Básicos', 'GASTO', 'DEUDORA', '5-02'],
        ['5-02-002', 'Depreciación', 'GASTO', 'DEUDORA', '5-02'],
    ];

    public function run(): void
    {
        $this->s = Schema::activo();

        $empresas = DB::table("{$this->s}.empresas")->orderBy('id')->pluck('id');

        DB::transaction(function () use ($empresas) {
            foreach ($empresas as $empresaId) {
                $empresaId = (int) $empresaId;

                $this->catalogoCuentas($empresaId);
                $this->tiposComprobante($empresaId);

                $periodo = $this->periodoAbierto($empresaId);
                if ($periodo === null) {
                    continue;
                }

                $usuarioId = $this->usuarioEmpresa($empresaId);
                $this->apertura($empresaId, (int) $periodo->periodo_id, $periodo, $usuarioId);
                $this->movimientos($empresaId, (int) $periodo->periodo_id, $periodo, $usuarioId);
            }
        });
    }

    private function catalogoCuentas(int $empresaId): void
    {
        foreach (self::GRUPOS as [$codigo, $nombre, $tipo, $naturaleza]) {
            $this->asegurarCuenta($empresaId, $codigo, $nombre, $tipo, $naturaleza, null, false);
        }

        foreach (self::SUBGRUPOS as [$codigo, $nombre, $tipo, $naturaleza, $padre]) {
            $this->asegurarCuenta($empresaId, $codigo, $nombre, $tipo, $naturaleza, $padre, false);
        }

        foreach (self::HOJAS as [$codigo, $nombre, $tipo, $naturaleza, $padre]) {
            $this->asegurarCuenta($empresaId, $codigo, $nombre, $tipo, $naturaleza, $padre, true);
        }
    }

    private function asegurarCuenta(
        int $empresaId,
        string $codigo,
        string $nombre,
        string $tipo,
        string $naturaleza,
        ?string $padreCodigo,
        bool $permiteMovimientos
    ): void {
        $existente = DB::table("{$this->s}.plan_cuentas")
            ->where('empresa_id', $empresaId)
            ->where('codigo', $codigo)
            ->value('cuenta_id');

        if ($existente !== null) {
            $this->cuentas[$empresaId][$codigo] = (int) $existente;

            return;
        }

        $padreId = $padreCodigo === null
            ? null
            : ($this->cuentas[$empresaId][$padreCodigo]
                ?? (int) DB::table("{$this->s}.plan_cuentas")
                    ->where('empresa_id', $empresaId)
                    ->where('codigo', $padreCodigo)
                    ->value('cuenta_id'));

        $cuentaId = DB::table("{$this->s}.plan_cuentas")->insertGetId([
            'empresa_id' => $empresaId,
            'cuenta_padre_id' => $padreId ?: null,
            'codigo' => $codigo,
            'nombre' => $nombre,
            'descripcion' => $nombre,
            'tipo_cuenta' => $tipo,
            'naturaleza' => $naturaleza,
            'nivel' => $padreId ? 2 : 1,
            'permite_movimientos' => $permiteMovimientos,
            'estado' => 'ACTIVA',
        ], 'cuenta_id');

        $this->cuentas[$empresaId][$codigo] = (int) $cuentaId;
    }

    private function tiposComprobante(int $empresaId): void
    {
        foreach (self::TIPOS as [$codigo, $nombre, $descripcion]) {
            $existente = DB::table("{$this->s}.tipos_comprobantes")
                ->where('empresa_id', $empresaId)
                ->where('codigo', $codigo)
                ->value('tipo_comprobante_id');

            if ($existente !== null) {
                $this->tipos[$empresaId][$codigo] = (int) $existente;
                continue;
            }

            $id = DB::table("{$this->s}.tipos_comprobantes")->insertGetId([
                'empresa_id' => $empresaId,
                'codigo' => $codigo,
                'nombre' => $nombre,
                'descripcion' => $descripcion,
                'estado' => 'ACTIVO',
            ], 'tipo_comprobante_id');

            $this->tipos[$empresaId][$codigo] = (int) $id;
        }
    }

    private function periodoAbierto(int $empresaId): ?object
    {
        $periodo = DB::table("{$this->s}.periodos_contables")
            ->where('empresa_id', $empresaId)
            ->where('estado', 'ABIERTO')
            ->orderBy('fecha_inicio')
            ->first();

        if ($periodo !== null) {
            return $periodo;
        }

        $existe2026 = DB::table("{$this->s}.periodos_contables")
            ->where('empresa_id', $empresaId)
            ->where('nombre', 'Ejercicio 2026')
            ->exists();

        $nombre = $existe2026 ? 'Ejercicio 2027' : 'Ejercicio 2026';
        $inicio = $existe2026 ? '2027-01-01' : '2026-01-01';
        $fin = $existe2026 ? '2027-12-31' : '2026-12-31';

        DB::table("{$this->s}.periodos_contables")->insert([
            'empresa_id' => $empresaId,
            'nombre' => $nombre,
            'fecha_inicio' => $inicio,
            'fecha_fin' => $fin,
            'estado' => 'ABIERTO',
        ]);

        return DB::table("{$this->s}.periodos_contables")
            ->where('empresa_id', $empresaId)
            ->where('estado', 'ABIERTO')
            ->orderByDesc('periodo_id')
            ->first();
    }

    private function usuarioEmpresa(int $empresaId): int
    {
        $usuarioId = DB::table("{$this->s}.usuario_empresa")
            ->where('empresa_id', $empresaId)
            ->where('activo', true)
            ->value('usuario_id');

        if ($usuarioId !== null) {
            return (int) $usuarioId;
        }

        return (int) DB::table("{$this->s}.usuarios")->orderBy('id')->value('id');
    }

    private function apertura(int $empresaId, int $periodoId, object $periodo, int $usuarioId): void
    {
        $inicio = Carbon::parse($periodo->fecha_inicio);

        $this->registrar(
            $empresaId,
            $periodoId,
            'APERTURA',
            'AUT-AP-'.$inicio->format('Ym').'-01',
            $inicio->copy(),
            'Asiento de apertura del ejercicio '.$inicio->format('Y'),
            [
                ['1-01-001', 'Saldo inicial de caja y bancos', 25000, 0],
                ['1-02-001', 'Saldo inicial de equipos', 8000, 0],
                ['3-01-001', 'Capital aportado por socios', 0, 33000],
            ],
            $usuarioId
        );
    }

    private function movimientos(int $empresaId, int $periodoId, object $periodo, int $usuarioId): void
    {
        $inicio = Carbon::parse($periodo->fecha_inicio);
        $fin = Carbon::parse($periodo->fecha_fin);
        $meses = (int) min(11, $inicio->diffInMonths($fin->copy()->addDay()));

        for ($mes = 1; $mes <= $meses; $mes++) {
            $fecha = $inicio->copy()->addMonthsNoOverflow($mes - 1)->day(15);

            if ($fecha->greaterThan($fin)) {
                break;
            }

            $etiqueta = $fecha->format('Y-m');
            $base = 1500 + ($mes * 250);

            $this->registrar(
                $empresaId,
                $periodoId,
                'INGRESO',
                'AUT-I-'.$fecha->format('Ym').'-01',
                $fecha->copy()->day(5),
                'Venta de servicios al contado '.$etiqueta,
                [
                    ['1-01-001', 'Cobro al contado', $base, 0],
                    ['4-01-001', 'Ingreso por servicios', 0, $base],
                ],
                $usuarioId
            );

            $gastos = round($base * 0.40, 2);
            $this->registrar(
                $empresaId,
                $periodoId,
                'EGRESO',
                'AUT-E-'.$fecha->format('Ym').'-01',
                $fecha->copy()->day(10),
                'Pago de gastos operativos '.$etiqueta,
                [
                    ['5-01-002', 'Gastos de operación', $gastos, 0],
                    ['1-01-001', 'Salida de caja', 0, $gastos],
                ],
                $usuarioId
            );

            $sueldos = round($base * 0.45, 2);
            $this->registrar(
                $empresaId,
                $periodoId,
                'EGRESO',
                'AUT-E-'.$fecha->format('Ym').'-02',
                $fecha->copy()->day(28),
                'Pago de sueldos y salarios '.$etiqueta,
                [
                    ['5-01-001', 'Sueldos del personal', $sueldos, 0],
                    ['1-01-001', 'Salida de caja', 0, $sueldos],
                ],
                $usuarioId
            );

            if ($mes % 2 === 0) {
                $venta = round($base * 0.60, 2);
                $this->registrar(
                    $empresaId,
                    $periodoId,
                    'AJUSTE',
                    'AUT-A-'.$fecha->format('Ym').'-01',
                    $fecha->copy()->day(18),
                    'Venta de servicios a crédito '.$etiqueta,
                    [
                        ['1-01-002', 'Cuenta por cobrar a clientes', $venta, 0],
                        ['4-01-001', 'Ingreso por servicios', 0, $venta],
                    ],
                    $usuarioId
                );
            } else {
                $equipo = round($base * 0.20, 2);
                $this->registrar(
                    $empresaId,
                    $periodoId,
                    'AJUSTE',
                    'AUT-A-'.$fecha->format('Ym').'-01',
                    $fecha->copy()->day(18),
                    'Compra de equipo de cómputo al crédito '.$etiqueta,
                    [
                        ['1-02-001', 'Equipo adquirido', $equipo, 0],
                        ['2-01-001', 'Cuenta por pagar a proveedor', 0, $equipo],
                    ],
                    $usuarioId
                );
            }

            if ($mes % 2 === 0) {
                $cobro = round($base * 0.35, 2);
                $this->registrar(
                    $empresaId,
                    $periodoId,
                    'TRASPASO',
                    'AUT-T-'.$fecha->format('Ym').'-01',
                    $fecha->copy()->day(24),
                    'Cobro de cuentas por cobrar '.$etiqueta,
                    [
                        ['1-01-001', 'Ingreso a caja', $cobro, 0],
                        ['1-01-002', 'Cancelación de cuenta por cobrar', 0, $cobro],
                    ],
                    $usuarioId
                );
            } else {
                $pago = round($base * 0.15, 2);
                $this->registrar(
                    $empresaId,
                    $periodoId,
                    'TRASPASO',
                    'AUT-T-'.$fecha->format('Ym').'-01',
                    $fecha->copy()->day(24),
                    'Pago a proveedores '.$etiqueta,
                    [
                        ['2-01-001', 'Cancelación de cuenta por pagar', $pago, 0],
                        ['1-01-001', 'Salida de caja', 0, $pago],
                    ],
                    $usuarioId
                );
            }

            if ($mes % 3 === 0) {
                $servicios = round($base * 0.12, 2);
                $this->registrar(
                    $empresaId,
                    $periodoId,
                    'EGRESO',
                    'AUT-E-'.$fecha->format('Ym').'-03',
                    $fecha->copy()->day(20),
                    'Servicios básicos por pagar '.$etiqueta,
                    [
                        ['5-02-001', 'Servicios básicos', $servicios, 0],
                        ['2-01-001', 'Cuenta por pagar a proveedor', 0, $servicios],
                    ],
                    $usuarioId
                );

                $depreciacion = round($base * 0.03, 2);
                $this->registrar(
                    $empresaId,
                    $periodoId,
                    'AJUSTE',
                    'AUT-A-'.$fecha->format('Ym').'-02',
                    $fecha->copy()->day(27),
                    'Depreciación del periodo '.$etiqueta,
                    [
                        ['5-02-002', 'Gasto por depreciación', $depreciacion, 0],
                        ['1-02-001', 'Depreciación acumulada', 0, $depreciacion],
                    ],
                    $usuarioId
                );
            }
        }

        $borradorFecha = $fin->copy()->subDays(2);
        if ($borradorFecha->greaterThanOrEqualTo($inicio)) {
            $this->registrar(
                $empresaId,
                $periodoId,
                'INGRESO',
                'AUT-B-'.$borradorFecha->format('Ym').'-01',
                $borradorFecha,
                'Borrador pendiente de contabilizar',
                [
                    ['1-01-001', 'Cobro pendiente', 800, 0],
                    ['4-02-001', 'Otros ingresos', 0, 800],
                ],
                $usuarioId,
                false
            );
        }
    }

    /**
     * @param  array<int, array{0:string,1:string,2:float|int,3:float|int}>  $lineas
     */
    private function registrar(
        int $empresaId,
        int $periodoId,
        string $tipoCodigo,
        string $numero,
        Carbon $fecha,
        string $glosa,
        array $lineas,
        int $usuarioId,
        bool $contabilizar = true
    ): void {
        $tipoId = $this->tipos[$empresaId][$tipoCodigo] ?? null;

        if ($tipoId === null) {
            return;
        }

        $existe = DB::table("{$this->s}.comprobantes")
            ->where('empresa_id', $empresaId)
            ->where('tipo_comprobante_id', $tipoId)
            ->where('numero', $numero)
            ->exists();

        if ($existe) {
            return;
        }

        $comprobanteId = DB::table("{$this->s}.comprobantes")->insertGetId([
            'empresa_id' => $empresaId,
            'periodo_id' => $periodoId,
            'tipo_comprobante_id' => $tipoId,
            'numero' => $numero,
            'fecha' => $fecha->toDateString(),
            'glosa' => $glosa,
            'estado' => 'BORRADOR',
            'usuario_id' => $usuarioId,
        ], 'comprobante_id');

        $asientoId = DB::table("{$this->s}.asientos_contables")->insertGetId([
            'comprobante_id' => $comprobanteId,
            'empresa_id' => $empresaId,
            'fecha' => $fecha->toDateString(),
            'descripcion' => $glosa,
            'estado' => 'BORRADOR',
        ], 'asiento_id');

        $numeroLinea = 0;
        foreach ($lineas as [$codigo, $descripcion, $debe, $haber]) {
            $numeroLinea++;
            $cuentaId = $this->cuentas[$empresaId][$codigo] ?? null;

            if ($cuentaId === null) {
                continue;
            }

            DB::table("{$this->s}.detalle_asientos_contables")->insert([
                'asiento_id' => $asientoId,
                'empresa_id' => $empresaId,
                'cuenta_id' => $cuentaId,
                'numero_linea' => $numeroLinea,
                'descripcion' => $descripcion,
                'debe' => round((float) $debe, 2),
                'haber' => round((float) $haber, 2),
            ]);
        }

        if ($contabilizar) {
            DB::statement("CALL {$this->s}.sp_contabilizar_asiento({$comprobanteId})");
        }
    }
}
