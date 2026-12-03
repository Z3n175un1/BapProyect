<?php

namespace Database\Seeders;

use App\Support\Schema;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * Datos ficticios de demostración para TODAS las secciones + aumento de
 * suscripciones. Idempotente por claves de negocio (NIT / correo).
 *
 * Uso: php artisan db:seed --class=DatosFicticiosSeeder
 */
class DatosFicticiosSeeder extends Seeder
{
    private string $s;

    public function run(): void
    {
        $this->s = Schema::activo();

        DB::transaction(function () {
            $this->nuevasEmpresas();
            $this->nuevosUsuarios();
            $this->suscripcionesYPagos();

            foreach ([1, 3] as $empresaId) {
                $this->proveedoresComprasCxp($empresaId);
                $this->productosInventario($empresaId);
                $this->cajasYMovimientos($empresaId);
                $this->comprobantes($empresaId);
            }

            $this->clientesVentasCobros();
            $this->respaldos();
            $this->eventosSeguridad();
        });
    }

    private function nuevasEmpresas(): void
    {
        $nuevas = [
            ['Comercial Andina SRL', 'FICT-1001'],
            ['Gas Sur Distribuciones', 'FICT-1002'],
            ['Energía del Oriente SRL', 'FICT-1003'],
            ['Combustibles Centro SRL', 'FICT-1004'],
            ['Andes Gas & Servicios', 'FICT-1005'],
            ['Red Gas Bolivia SRL', 'FICT-1006'],
            ['Distribuidora Norte SRL', 'FICT-1007'],
            ['Servicios Térmicos Sur', 'FICT-1008'],
        ];

        $ahora = now();

        foreach ($nuevas as [$razon, $nit]) {
            if (DB::table("{$this->s}.empresas")->where('nit', $nit)->exists()) {
                continue;
            }

            DB::table("{$this->s}.empresas")->insert([
                'razon_social' => $razon,
                'nit' => $nit,
                'activo' => true,
                'creado_en' => $ahora->copy()->subMonths(rand(1, 8)),
                'actualizado_en' => $ahora,
            ]);
        }
    }

    private function nuevosUsuarios(): void
    {
        $rolSupervisor = DB::table("{$this->s}.roles")->where('codigo', 'SUPERVISOR')->value('id');
        $empresas = DB::table("{$this->s}.empresas")->where('nit', 'like', 'FICT-%')->orderBy('id')->limit(4)->get();
        $ahora = now();
        $nombres = ['Marco Quispe', 'Lucía Rojas', 'Carlos Aramayo', 'Paola Suárez'];

        foreach ($empresas as $i => $empresa) {
            $correo = 'supervisor'.($i + 1).'@ficticio.bo';

            if (DB::table("{$this->s}.usuarios")->where('correo', $correo)->exists()) {
                continue;
            }

            $usuarioId = DB::table("{$this->s}.usuarios")->insertGetId([
                'correo' => $correo,
                'nombre_completo' => $nombres[$i] ?? 'Supervisor Ficticio',
                'contrasena_hash' => Hash::make('Supervisor123!'),
                'activo' => true,
                'requiere_cambio_contrasena' => false,
                'intentos_fallidos' => 0,
                'ultimo_acceso_en' => $ahora->copy()->subDays(rand(0, 20)),
                'creado_en' => $ahora->copy()->subMonths(rand(0, 5)),
                'actualizado_en' => $ahora,
            ], 'id');

            DB::table("{$this->s}.usuario_empresa")->insert([
                'usuario_id' => $usuarioId,
                'empresa_id' => $empresa->id,
                'principal' => true,
                'activo' => true,
                'creado_en' => $ahora,
            ]);

            if ($rolSupervisor) {
                DB::table("{$this->s}.usuario_roles")->insert([
                    'usuario_id' => $usuarioId,
                    'rol_id' => $rolSupervisor,
                    'asignado_por' => 1,
                    'creado_en' => $ahora,
                    'actualizado_en' => $ahora,
                ]);
            }
        }
    }

    private function suscripcionesYPagos(): void
    {
        $empresas = DB::table("{$this->s}.empresas")->orderBy('id')->pluck('id');
        $ahora = now();

        $catalogo = DB::table("{$this->s}.modulo_suscripciones")->pluck('modulo_id', 'codigo');
        $modulosCatalogo = collect();

        foreach (DB::table("{$this->s}.modulos")->orderBy('id')->take(12)->get() as $modulo) {
            if (! isset($catalogo[$modulo->codigo])) {
                $nuevoId = DB::table("{$this->s}.modulo_suscripciones")->insertGetId([
                    'codigo' => $modulo->codigo,
                    'nombre' => $modulo->nombre,
                    'descripcion' => $modulo->descripcion,
                    'activo' => true,
                    'created_at' => $ahora,
                    'updated_at' => $ahora,
                ], 'modulo_id');
                $catalogo[$modulo->codigo] = $nuevoId;
            }

            $modulosCatalogo->push($catalogo[$modulo->codigo]);
        }
        $vigentes = ['activa', 'pendiente_pago', 'en_prorroga'];
        $metodos = ['TRANSFERENCIA', 'QR', 'EFECTIVO', 'TARJETA'];

        foreach ($empresas as $indice => $empresaId) {
            $tieneVigente = DB::table("{$this->s}.suscripciones")
                ->where('empresa_id', $empresaId)
                ->whereIn('estado', $vigentes)
                ->exists();

            $lote = [];

            $tieneHistorial = DB::table("{$this->s}.suscripciones")
                ->where('empresa_id', $empresaId)
                ->whereIn('estado', ['vencida', 'cancelada'])
                ->exists();

            if (! $tieneHistorial) {
                $lote[] = [
                    'estado' => $indice % 2 === 0 ? 'vencida' : 'cancelada',
                    'plan' => 1,
                    'inicio' => $ahora->copy()->subMonths(rand(10, 20))->startOfMonth(),
                ];
            }

            if (! $tieneVigente) {
                $lote[] = [
                    'estado' => $vigentes[$indice % count($vigentes)],
                    'plan' => $indice % 2 === 0 ? 1 : 2,
                    'inicio' => $ahora->copy()->subMonths(rand(0, 4))->startOfMonth(),
                ];
            }

            foreach ($lote as $item) {
                $planId = $item['plan'];
                $duracion = $planId === 1 ? 1 : 12;
                $estado = $item['estado'];
                $inicio = $item['inicio'];
                $vencimiento = $inicio->copy()->addMonths($duracion);

                $suscripcionId = DB::table("{$this->s}.suscripciones")->insertGetId([
                    'empresa_id' => $empresaId,
                    'plan_id' => $planId,
                    'estado' => $estado,
                    'fecha_inicio' => $inicio,
                    'fecha_vencimiento' => $vencimiento,
                    'fecha_fin_prorroga' => $estado === 'en_prorroga' ? $vencimiento->copy()->addDays(15) : null,
                    'created_at' => $inicio,
                    'updated_at' => $ahora,
                ], 'suscripcion_id');

                foreach ($modulosCatalogo->slice(0, 6 + ($indice % 4)) as $moduloId) {
                    DB::table("{$this->s}.suscripcion_modulos")->insert([
                        'suscripcion_id' => $suscripcionId,
                        'modulo_id' => $moduloId,
                        'habilitado' => true,
                        'restricciones' => json_encode(new \stdClass()),
                        'created_at' => $inicio,
                        'updated_at' => $ahora,
                    ]);
                }

                DB::table("{$this->s}.historial_suscripciones")->insert([
                    'suscripcion_id' => $suscripcionId,
                    'evento' => 'CREACION',
                    'descripcion' => 'Suscripción generada con datos de demostración.',
                    'estado_anterior' => null,
                    'estado_nuevo' => $estado,
                    'detalles' => json_encode(['plan_id' => $planId, 'origen' => 'seeder']),
                    'fecha_evento' => $inicio,
                ]);

                $pagado = in_array($estado, ['activa', 'vencida'], true);

                DB::table("{$this->s}.pagos")->insert([
                    'suscripcion_id' => $suscripcionId,
                    'monto' => $planId === 1 ? 3500 : 31500,
                    'moneda' => 'BOB',
                    'estado' => $pagado ? 'aprobado' : 'pendiente',
                    'metodo_pago' => $metodos[$indice % count($metodos)],
                    'referencia_externa' => 'FICT-'.$suscripcionId.'-0',
                    'fecha_pago' => $pagado ? $inicio->copy()->addDays(rand(1, 5)) : null,
                    'created_at' => $inicio,
                    'updated_at' => $ahora,
                ]);

                if ($estado === 'activa') {
                    DB::table("{$this->s}.pagos")->insert([
                        'suscripcion_id' => $suscripcionId,
                        'monto' => $planId === 1 ? 3500 : 31500,
                        'moneda' => 'BOB',
                        'estado' => 'rechazado',
                        'metodo_pago' => $metodos[($indice + 1) % count($metodos)],
                        'referencia_externa' => 'FICT-'.$suscripcionId.'-1',
                        'fecha_pago' => null,
                        'created_at' => $inicio,
                        'updated_at' => $ahora,
                    ]);
                }
            }
        }
    }

    private function proveedoresComprasCxp(int $empresaId): void
    {
        $ahora = now();
        $proveedores = [
            ['Distribuidora El Sol', '2-1234567'],
            ['Repuestos Andinos', '3-7654321'],
            ['Transportes Bolívar', '1-9988776'],
            ['Suministros Gas SRL', '4-1122334'],
            ['Servicios Técnicos Sur', '5-5566778'],
        ];

        foreach ($proveedores as $i => [$razon, $nit]) {
            $proveedorId = DB::table("{$this->s}.proveedores")->insertGetId([
                'empresa_id' => $empresaId,
                'razon_social' => $razon,
                'nit' => $nit,
                'telefono' => '7'.rand(1000000, 9999999),
                'email' => 'proveedor'.($i + 1).'.'.$empresaId.'@ficticio.bo',
                'direccion' => 'Av. Demo #'.rand(100, 999),
                'activo' => true,
                'creado_en' => $ahora->copy()->subMonths(rand(1, 6)),
                'actualizado_en' => $ahora,
            ], 'id');

            for ($c = 0; $c < 3; $c++) {
                $fecha = $ahora->copy()->subDays(rand(1, 120));
                $monto = rand(800, 9000) + 0.5;
                $estadoCompra = ['PENDIENTE', 'PAGADA', 'PARCIAL'][($i + $c) % 3];

                $compraId = DB::table("{$this->s}.compras")->insertGetId([
                    'empresa_id' => $empresaId,
                    'proveedor_id' => $proveedorId,
                    'fecha' => $fecha,
                    'numero_documento' => 'CMP-'.$empresaId.'-'.$i.$c,
                    'tipo' => 'COMPRA',
                    'monto_bob' => $monto,
                    'monto_usd' => round($monto / 6.96, 2),
                    'moneda' => 1,
                    'estado' => $estadoCompra,
                    'observaciones' => 'Compra de demostración.',
                    'creado_en' => $fecha,
                    'actualizado_en' => $ahora,
                ], 'id');

                $cxpId = DB::table("{$this->s}.cuentas_por_pagar")->insertGetId([
                    'empresa_id' => $empresaId,
                    'proveedor_id' => $proveedorId,
                    'compra_id' => $compraId,
                    'fecha' => $fecha,
                    'fecha_vencimiento' => $fecha->copy()->addDays(30),
                    'numero_documento' => 'CXP-'.$empresaId.'-'.$i.$c,
                    'monto_bob' => $monto,
                    'monto_usd' => round($monto / 6.96, 2),
                    'moneda' => 1,
                    'estado' => $estadoCompra === 'PAGADA' ? 'PAGADA' : 'PENDIENTE',
                    'observaciones' => 'Cuenta por pagar de demostración.',
                    'creado_en' => $fecha,
                    'actualizado_en' => $ahora,
                ], 'id');

                if ($estadoCompra !== 'PENDIENTE') {
                    DB::table("{$this->s}.pagos_cuentas_por_pagar")->insert([
                        'empresa_id' => $empresaId,
                        'cxp_id' => $cxpId,
                        'fecha' => $fecha->copy()->addDays(rand(3, 20)),
                        'monto' => $estadoCompra === 'PAGADA' ? $monto : round($monto / 2, 2),
                        'moneda' => 1,
                        'numero_documento_pago' => 'PAG-'.$empresaId.'-'.$i.$c,
                        'observaciones' => 'Pago de demostración.',
                        'creado_en' => $ahora,
                    ]);
                }
            }
        }
    }

    private function productosInventario(int $empresaId): void
    {
        $ahora = now();
        $productos = [
            ['GLP-001', 'Gas Licuado 10kg', 'UNIDAD'],
            ['GLP-002', 'Gas Licuado 45kg', 'UNIDAD'],
            ['REG-001', 'Regulador de presión', 'UNIDAD'],
            ['MAN-001', 'Manguera reforzada', 'METRO'],
            ['VAL-001', 'Válvula de seguridad', 'UNIDAD'],
            ['KIT-001', 'Kit de instalación', 'KIT'],
            ['SER-001', 'Servicio de instalación', 'SERVICIO'],
            ['GAS-001', 'Gas Natural m3', 'M3'],
        ];

        foreach ($productos as $i => [$codigo, $nombre, $unidad]) {
            $precioCompra = rand(20, 400);

            $productoId = DB::table("{$this->s}.productos")->insertGetId([
                'empresa_id' => $empresaId,
                'codigo' => $codigo.'-'.$empresaId,
                'nombre' => $nombre,
                'descripcion' => 'Producto de demostración.',
                'unidad' => $unidad,
                'precio_compra' => $precioCompra,
                'precio_venta' => $precioCompra * 1.35,
                'stock_minimo' => 5,
                'activo' => true,
                'created_at' => $ahora->copy()->subMonths(rand(1, 6)),
                'updated_at' => $ahora,
            ], 'id');

            for ($m = 0; $m < 4; $m++) {
                DB::table("{$this->s}.movimientos_inventario")->insert([
                    'empresa_id' => $empresaId,
                    'producto_id' => $productoId,
                    'tipo' => $m % 2 === 0 ? 'ENTRADA' : 'SALIDA',
                    'cantidad' => rand(5, 80),
                    'costo_unitario' => $precioCompra,
                    'motivo' => 'Movimiento de demostración.',
                    'referencia' => 'INV-'.$empresaId.'-'.$i.$m,
                    'fecha' => $ahora->copy()->subDays(rand(1, 90))->toDateString(),
                    'usuario_id' => 1,
                    'created_at' => $ahora,
                ]);
            }
        }
    }

    private function cajasYMovimientos(int $empresaId): void
    {
        $ahora = now();
        $cajas = [
            ['Caja Principal', 'CAJA', null, null],
            ['Banco Unión', 'BANCO', 'Banco Unión', '1000123456'],
            ['Banco Mercantil', 'BANCO', 'Banco Mercantil', '2000987654'],
        ];

        $ids = [];

        foreach ($cajas as [$nombre, $tipo, $banco, $cuenta]) {
            $ids[] = DB::table("{$this->s}.cajas_bancos")->insertGetId([
                'empresa_id' => $empresaId,
                'nombre' => $nombre,
                'tipo' => $tipo,
                'moneda' => 1,
                'banco' => $banco,
                'numero_cuenta' => $cuenta,
                'saldo_inicial' => rand(1000, 9000),
                'activo' => true,
                'creado_en' => $ahora->copy()->subMonths(rand(1, 6)),
                'actualizado_en' => $ahora,
            ], 'id');
        }

        foreach ($ids as $cajaId) {
            for ($m = 0; $m < 6; $m++) {
                DB::table("{$this->s}.movimientos_cajas_bancos")->insert([
                    'empresa_id' => $empresaId,
                    'caja_id' => $cajaId,
                    'tipo' => $m % 2 === 0 ? 'INGRESO' : 'EGRESO',
                    'fecha' => $ahora->copy()->subDays(rand(1, 60))->toDateString(),
                    'monto' => rand(100, 3000),
                    'concepto' => 'Movimiento de caja de demostración.',
                    'referencia' => 'MOV-'.$cajaId.'-'.$m,
                    'creado_en' => $ahora,
                ]);
            }
        }

        for ($m = 0; $m < 10; $m++) {
            DB::table("{$this->s}.movimientos_caja")->insert([
                'empresa_id' => $empresaId,
                'tipo' => $m % 2 === 0 ? 'INGRESO' : 'EGRESO',
                'fecha' => $ahora->copy()->subDays(rand(1, 45))->toDateString(),
                'concepto' => ['Venta de gas', 'Pago a proveedor', 'Cobro de cliente', 'Gasto operativo'][$m % 4],
                'monto' => rand(150, 4500),
                'moneda' => 1,
                'referencia' => 'MCJ-'.$empresaId.'-'.$m,
                'usuario_id' => 1,
                'created_at' => $ahora,
            ]);
        }
    }

    private function comprobantes(int $empresaId): void
    {
        $periodoId = DB::table("{$this->s}.periodos_contables")
            ->where('empresa_id', $empresaId)->where('estado', 'ABIERTO')->value('periodo_id');
        $tipos = DB::table("{$this->s}.tipos_comprobantes")
            ->where('empresa_id', $empresaId)->pluck('tipo_comprobante_id');

        if (! $periodoId || $tipos->isEmpty()) {
            return;
        }

        $ahora = now();

        for ($i = 0; $i < 12; $i++) {
            DB::table("{$this->s}.comprobantes")->insert([
                'empresa_id' => $empresaId,
                'periodo_id' => $periodoId,
                'tipo_comprobante_id' => $tipos[$i % $tipos->count()],
                'numero' => 'COMP-'.$empresaId.'-'.str_pad((string) ($i + 1), 4, '0', STR_PAD_LEFT),
                'fecha' => $ahora->copy()->subDays(rand(1, 60))->toDateString(),
                'glosa' => 'Comprobante de demostración #'.($i + 1),
                'estado' => $i % 7 === 0 ? 'ANULADO' : 'CONTABILIZADO',
                'usuario_id' => 1,
                'motivo_anulacion' => $i % 7 === 0 ? 'Registro de prueba.' : null,
                'created_at' => $ahora,
                'updated_at' => $ahora,
            ]);
        }
    }

    private function clientesVentasCobros(): void
    {
        $ahora = now();
        $nombres = [
            'Juan Pérez', 'María López', 'Pedro Mamani', 'Ana Flores', 'Luis Choque',
            'Carla Gutiérrez', 'Jorge Villca', 'Sofía Ticona', 'Raúl Condori',
            'Elena Apaza', 'Diego Salazar', 'Rosa Huanca',
        ];

        $clienteIds = [];
        $maxCliente = (int) DB::table("{$this->s}.cliente")->max('id');

        foreach ($nombres as $i => $nombre) {
            $nuevoId = ++$maxCliente;
            $clienteIds[] = $nuevoId;

            DB::table("{$this->s}.cliente")->insert([
                'id' => $nuevoId,
                'razon_social' => $nombre,
                'tipo_documento' => 2,
                'numero_documento' => '70'.rand(1000000, 9999999),
                'tipo_cliente' => $i % 2 === 0 ? 1 : 2,
                'direccion' => 'Zona Demo #'.rand(10, 900),
                'email' => 'cliente'.($i + 1).'@ficticio.bo',
                'telefono1' => '6'.rand(1000000, 9999999),
            ]);
        }

        foreach ($clienteIds as $i => $clienteId) {
            for ($d = 0; $d < 2; $d++) {
                $fecha = $ahora->copy()->subDays(rand(1, 90));
                $monto = rand(300, 6000) + 0.5;

                $documentoId = DB::table("{$this->s}.documento_venta")->insertGetId([
                    'cliente_id' => $clienteId,
                    'codigo_movimiento' => $d === 0 ? 1 : 2,
                    'fecha_movimiento' => $fecha->toDateString(),
                    'numero_documento' => 'DV-'.$clienteId.'-'.$d,
                    'monto_bob' => $monto,
                    'monto_usd' => round($monto / 6.96, 2),
                    'moneda_documento' => 1,
                    'fecha_vencimiento' => $fecha->copy()->addDays(30)->toDateString(),
                ], 'id');

                if ($d === 0 && $i % 2 === 0) {
                    DB::table("{$this->s}.transacciones")->insert([
                        'id_documento_venta' => $documentoId,
                        'tipo_movimiento' => 2,
                        'monto_bob' => round($monto / 2, 2),
                        'monto_usd' => round($monto / 2 / 6.96, 2),
                        'fecha_movimiento' => $fecha->copy()->addDays(rand(1, 10))->toDateString(),
                        'numero_documento_pago' => 'COB-'.$documentoId,
                    ]);
                }
            }
        }
    }

    private function respaldos(): void
    {
        $ahora = now();

        for ($i = 0; $i < 10; $i++) {
            DB::table("{$this->s}.respaldos")->insert([
                'nombre' => 'respaldo_ficticio_'.$ahora->copy()->subDays($i)->format('Ymd').'.sql',
                'descripcion' => 'Respaldo de demostración.',
                'tamano_bytes' => rand(500000, 8000000),
                'estado' => $i === 0 ? 'FALLIDO' : 'EXITOSO',
                'respaldado_en' => $ahora->copy()->subDays($i),
                'creado_en' => $ahora->copy()->subDays($i),
                'actualizado_en' => $ahora,
            ]);
        }
    }

    private function eventosSeguridad(): void
    {
        $ahora = now();
        $usuarios = DB::table("{$this->s}.usuarios")->pluck('id')->values();

        if ($usuarios->isEmpty()) {
            return;
        }

        for ($i = 0; $i < 60; $i++) {
            DB::table("{$this->s}.eventos_seguridad")->insert([
                'usuario_id' => $usuarios[$i % $usuarios->count()],
                'tipo_evento' => ['INICIO_SESION', 'ACCESO_DENEGADO', 'CONTRASENA_ACTUALIZADA', 'CIERRE_SESION'][$i % 4],
                'descripcion' => 'Evento de seguridad de demostración.',
                'severidad' => $i % 5 === 0 ? 'CRITICO' : 'INFO',
                'direccion_ip' => '192.168.1.'.rand(2, 240),
                'agente_usuario' => 'Seeder/Demo',
                'creado_en' => $ahora->copy()->subDays(rand(0, 45)),
            ]);
        }
    }
}
