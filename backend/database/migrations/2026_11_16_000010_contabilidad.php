<?php

use App\Support\Schema as EsquemaVisualGas;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;

/**
 * Contabilidad del contador â€” datos REALES en BD (16/11).
 *
 * Sustituye los datos ficticios del frontend por tablas propias, siguiendo
 * el estilo singular del DDL del dueÃ±o:
 *   cuenta_contable      â†’ plan de cuentas
 *   libro_contable       â†’ Ã­ndice de libros (diario, mayor, comprasâ€¦)
 *   asiento_contable     â†’ libro diario
 *   periodo_contable     â†’ periodos abiertos/cerrados
 *   estado_financiero    â†’ reportes generados (BG, ER, FE, EP)
 *   estadistica_mensual  â†’ serie ingresos/egresos para grÃ¡ficos
 */
return new class extends Migration
{
    public function up(): void
    {
        $s = EsquemaVisualGas::activo();

        Schema::dropIfExists("{$s}.estadistica_mensual");
        Schema::dropIfExists("{$s}.estado_financiero");
        Schema::dropIfExists("{$s}.periodo_contable");
        Schema::dropIfExists("{$s}.asiento_contable");
        Schema::dropIfExists("{$s}.libro_contable");
        Schema::dropIfExists("{$s}.cuenta_contable");

        /* ---------------------------------------------------------------- */
        /* PLAN DE CUENTAS                                                  */
        /* ---------------------------------------------------------------- */
        Schema::create("{$s}.cuenta_contable", function (Blueprint $table) {
            $table->increments('id');
            $table->string('codigo', 12)->unique();
            $table->string('nombre', 60);
            $table->string('tipo', 12);
            $table->decimal('saldo', 14, 2)->default(0);
            $table->string('estado', 12)->default('Conciliada');
            $table->timestampTz('creado_en', 0)->useCurrent();
        });

        /* ---------------------------------------------------------------- */
        /* LIBROS CONTABLES (Ã­ndice)                                        */
        /* ---------------------------------------------------------------- */
        Schema::create("{$s}.libro_contable", function (Blueprint $table) {
            $table->increments('id');
            $table->string('codigo', 4)->unique();
            $table->string('titulo', 40);
            $table->string('detalle', 80);
            $table->string('estado', 12);
            $table->timestampTz('creado_en', 0)->useCurrent();
        });

        /* ---------------------------------------------------------------- */
        /* LIBRO DIARIO (asientos)                                          */
        /* ---------------------------------------------------------------- */
        Schema::create("{$s}.asiento_contable", function (Blueprint $table) {
            $table->increments('id');
            $table->date('fecha');
            $table->string('referencia', 12);
            $table->string('glosa', 120);
            $table->decimal('debe', 14, 2)->default(0);
            $table->decimal('haber', 14, 2)->default(0);
            $table->string('estado', 14)->default('Contabilizado');
            $table->timestampTz('creado_en', 0)->useCurrent();
            $table->index('fecha', 'idx_asiento_fecha');
        });

        /* ---------------------------------------------------------------- */
        /* PERIODOS CONTABLES                                               */
        /* ---------------------------------------------------------------- */
        Schema::create("{$s}.periodo_contable", function (Blueprint $table) {
            $table->increments('id');
            $table->smallInteger('anio');
            $table->smallInteger('mes'); /* 1..12 */
            $table->string('estado', 8)->default('Cerrado'); /* Abierto|Cerrado */
            $table->integer('asientos')->default(0);
            $table->timestampTz('creado_en', 0)->useCurrent();
            $table->unique(['anio', 'mes']);
        });

        /* ---------------------------------------------------------------- */
        /* ESTADOS FINANCIEROS                                              */
        /* ---------------------------------------------------------------- */
        Schema::create("{$s}.estado_financiero", function (Blueprint $table) {
            $table->increments('id');
            $table->string('codigo', 3)->unique();
            $table->string('titulo', 40);
            $table->string('periodo', 60);
            $table->timestampTz('creado_en', 0)->useCurrent();
        });

        /* ---------------------------------------------------------------- */
        /* ESTADÃSTICAS MENSUALES (grÃ¡ficos)                                */
        /* ---------------------------------------------------------------- */
        Schema::create("{$s}.estadistica_mensual", function (Blueprint $table) {
            $table->increments('id');
            $table->smallInteger('anio');
            $table->smallInteger('mes'); /* 1..12 */
            $table->decimal('ingresos', 14, 2)->default(0);
            $table->decimal('egresos', 14, 2)->default(0);
            $table->unique(['anio', 'mes']);
        });

        /* ============================ SEEDS ============================= */

        $cuentas = [
            ['1-01-001', 'Caja y Bancos', 'Activo', 128450, 'Conciliada'],
            ['1-01-002', 'Cuentas por Cobrar', 'Activo', 76200, 'Por revisar'],
            ['1-02-003', 'AlmacÃ©n de Insumos', 'Activo', 34100, 'Conciliada'],
            ['1-03-001', 'Activos Fijos Â· Equipos de CÃ³mputo', 'Activo', 95600, 'Conciliada'],
            ['2-01-001', 'Cuentas por Pagar Comerciales', 'Pasivo', 51900, 'Por revisar'],
            ['2-02-001', 'Impuestos por Pagar', 'Pasivo', 12300, 'Conciliada'],
            ['3-01-001', 'Capital Social', 'Patrimonio', 150000, 'Conciliada'],
            ['3-03-001', 'Resultados Acumulados', 'Patrimonio', 48750, 'Conciliada'],
            ['4-01-001', 'Ingresos por Servicios', 'Ingreso', 212300, 'Conciliada'],
            ['4-02-001', 'Otros Ingresos', 'Ingreso', 17400, 'Por revisar'],
            ['5-01-001', 'Sueldos y Salarios', 'Egreso', 96100, 'Conciliada'],
            ['5-02-002', 'Gastos de OperaciÃ³n', 'Egreso', 38900, 'Conciliada'],
        ];
        foreach ($cuentas as $c) {
            DB::table("{$s}.cuenta_contable")->insert([
                'codigo' => $c[0], 'nombre' => $c[1], 'tipo' => $c[2],
                'saldo' => $c[3], 'estado' => $c[4],
            ]);
        }

        $libros = [
            ['DIA', 'Libro Diario', '124 asientos registrados este mes', 'Actualizado'],
            ['MAY', 'Libro Mayor', 'Balance de sumas y saldos al dÃ­a', 'Actualizado'],
            ['COM', 'Libro de Compras', '17 compras del perÃ­odo', 'Actualizado'],
            ['VEN', 'Libro de Ventas', '31 facturas emitidas del perÃ­odo', 'Por publicar'],
            ['IVA', 'Registro IVA', 'LiquidaciÃ³n mensual en preparaciÃ³n', 'Por publicar'],
            ['HIS', 'Historial de Asientos', 'Archivo completo desde 2021', 'Actualizado'],
        ];
        foreach ($libros as $l) {
            DB::table("{$s}.libro_contable")->insert([
                'codigo' => $l[0], 'titulo' => $l[1], 'detalle' => $l[2], 'estado' => $l[3],
            ]);
        }

        $asientos = [
            ['2026-11-03', 'F-1210', 'Cobro facturaciÃ³n F-1210 Â· Cliente Andes S.A.', 12750, 0, 'Contabilizado'],
            ['2026-11-03', 'SIE-0027', 'Compra de insumos de oficina', 0, 3180, 'Contabilizado'],
            ['2026-11-03', 'NOM-119', 'Asiento de nÃ³mina quincenal', 9800, 0, 'Contabilizado'],
            ['2026-11-02', 'F-1209', 'SuscripciÃ³n VisualGas Â· Cliente Andina', 4200, 0, 'Contabilizado'],
            ['2026-11-02', 'SIE-0026', 'Pago al proveedor LogÃ­stica Andina', 0, 2450, 'Por aprobar'],
            ['2026-11-02', 'AJ-0087', 'Ajuste de tipo de cambio de caja', 260, 0, 'Contabilizado'],
            ['2026-10-31', 'CIE-1221', 'Cierre contable de octubre', 0, 0, 'Contabilizado'],
            ['2026-10-31', 'F-1188', 'Cobro facturaciÃ³n F-1188 Â· Cliente Orbe', 2450, 0, 'Contabilizado'],
        ];
        foreach ($asientos as $a) {
            DB::table("{$s}.asiento_contable")->insert([
                'fecha' => $a[0], 'referencia' => $a[1], 'glosa' => $a[2],
                'debe' => $a[3], 'haber' => $a[4], 'estado' => $a[5],
            ]);
        }

        /* Periodos: Nov 2026 abierto; los 10 previos de 2026 y Nov 2025 cerrados. */
        for ($i = 0; $i < 12; $i++) {
            $anio = $i < 11 ? 2026 : 2025;
            $mes = ((11 - $i) % 12 + 12) % 12 + 1;
            DB::table("{$s}.periodo_contable")->insert([
                'anio' => $anio,
                'mes' => $mes,
                'estado' => $i === 0 ? 'Abierto' : 'Cerrado',
                'asientos' => $i === 0 ? 124 : 90 + (($i * 37) % 80),
            ]);
        }

        $estados = [
            ['BG', 'Balance General', 'Al 3 de noviembre de 2026'],
            ['ER', 'Estado de Resultados', 'Acumulado enero â€“ noviembre de 2026'],
            ['FE', 'Estado de Flujo de Efectivo', 'Enero â€“ noviembre de 2026'],
            ['EP', 'Estado de Cambios en el Patrimonio', 'Acumulado 2026'],
        ];
        foreach ($estados as $e) {
            DB::table("{$s}.estado_financiero")->insert([
                'codigo' => $e[0], 'titulo' => $e[1], 'periodo' => $e[2],
            ]);
        }

        $serie = [
            [1, 48200, 31500], [2, 51400, 30200], [3, 46900, 33800],
            [4, 55300, 35900], [5, 57800, 34100], [6, 60200, 36700],
            [7, 63100, 38200], [8, 59400, 37100], [9, 65800, 39600],
            [10, 68200, 40800], [11, 71900, 42300],
        ];
        foreach ($serie as $f) {
            DB::table("{$s}.estadistica_mensual")->insert([
                'anio' => 2026, 'mes' => $f[0], 'ingresos' => $f[1], 'egresos' => $f[2],
            ]);
        }
    }

    public function down(): void
    {
        $s = EsquemaVisualGas::activo();
        Schema::dropIfExists("{$s}.estadistica_mensual");
        Schema::dropIfExists("{$s}.estado_financiero");
        Schema::dropIfExists("{$s}.periodo_contable");
        Schema::dropIfExists("{$s}.asiento_contable");
        Schema::dropIfExists("{$s}.libro_contable");
        Schema::dropIfExists("{$s}.cuenta_contable");
    }
};

