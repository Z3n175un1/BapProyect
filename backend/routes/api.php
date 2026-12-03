<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\CajaController;
use App\Http\Controllers\ClientesController;
use App\Http\Controllers\ComercialController;
use App\Http\Controllers\EmpresaController;
use App\Http\Controllers\ConsultasController;
use App\Http\Controllers\ContabilidadController;
use App\Http\Controllers\CxcController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\EstadisticasController;
use App\Http\Controllers\InventarioController;
use App\Http\Controllers\LogController;
use App\Http\Controllers\ModulosHabilitadosController;
use App\Http\Controllers\OperacionesAutorizadasController;
use App\Http\Controllers\RecuperarContrasenaController;
use App\Http\Controllers\RegistroPublicoController;
use App\Http\Controllers\ReporteGlobalController;
use App\Http\Controllers\ReportesController;
use App\Http\Controllers\RespaldosController;
use App\Http\Controllers\RolesController;
use App\Http\Controllers\SuscripcionController;
use App\Http\Controllers\UsuarioController;
use Illuminate\Support\Facades\Route;

/*
 * API VisualGas — FASE C (autenticación) + FASE D/E (autorización).
 *
 * Autenticación por token opaco (guard propio sobre global.tokens_autenticacion).
 * No se usa Sanctum para NO duplicar el sistema de tokens ya modelado en la BD
 * (decisión documentada en database/sql/README.md FASE 5).
 *
 * Flujo: login → usuario → empresa → rol → permisos → módulos habilitado.
 * La autorización REAL vive aquí (middlewares); React sólo oculta opciones.
 */

/* Público */
Route::post('/auth/login', [AuthController::class, 'iniciarSesion']);
Route::post('/auth/2fa', [AuthController::class, 'verificar2FA']);
    Route::post('/auth/recuperar/solicitar', [RecuperarContrasenaController::class, 'solicitar']);
    Route::post('/auth/recuperar/pregunta', [RecuperarContrasenaController::class, 'pregunta']);
    Route::post('/auth/recuperar/restablecer', [RecuperarContrasenaController::class, 'restablecer']);

/* FASE 4 — registro público (landing → register → pago pendiente) */
Route::get('/registrarse/planes', [RegistroPublicoController::class, 'planes']);
Route::post('/registrarse', [RegistroPublicoController::class, 'registrar']);

/* Autenticado (guard visualgas) */
Route::middleware('auth.visualgas')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'yo']);
    Route::post('/auth/logout', [AuthController::class, 'cerrarSesion']);

    /* Dashboard del inicio: indicadores REALES según el rol del usuario. */
    Route::get('/dashboard', [DashboardController::class, 'resumen']);

    /* Opciones de personalización de la propia cuenta (FASE F). */
    Route::post('/auth/perfil', [AuthController::class, 'actualizarPerfil']);
    Route::post('/auth/empresa-principal', [AuthController::class, 'empresaPrincipal']);
    Route::post('/auth/cambiar-contrasena', [AuthController::class, 'cambiarContrasena']);
    Route::post('/auth/2fa/preparar', [AuthController::class, 'preparar2FA']);
    Route::post('/auth/2fa/activar', [AuthController::class, 'activar2FA']);

    /* Consulta de catálogo y acceso efectivo propio (sólo requiere sesión) */
    Route::get('/modulos', [ModulosHabilitadosController::class, 'disponibles']);
    Route::get('/modulos/efectivos', [ModulosHabilitadosController::class, 'efectivos']);

    /*
     * FASE D/E — administración de módulos habilitados.
     * El middleware modulo.visualgas aplica el acceso (A06) en cada ruta:
     * sólo administradores (usuarios con `modulos_habilitados` habilitado).
     */
    Route::middleware('modulo.visualgas:modulos_habilitados')->group(function () {
        Route::get('/modulos/usuarios', [ModulosHabilitadosController::class, 'usuarios']);
        Route::get('/modulos/habilitados/{usuarioId}', [
            ModulosHabilitadosController::class, 'habilitadosDeUsuario',
        ]);
        Route::get('/modulos/historial/{usuarioId}', [
            ModulosHabilitadosController::class, 'historial',
        ]);
        Route::post('/modulos/habilitados', [ModulosHabilitadosController::class, 'cambiarEstado']);
    });

    /*
     * FASE F — módulo respaldos: registro informativo de backups (A06 via
     * modulo.visualgas:respaldos; la lectura es del propio modulo).
     */
    Route::middleware('modulo.visualgas:respaldos')->group(function () {
        Route::get('/respaldos', [RespaldosController::class, 'listar']);
        Route::get('/respaldos/pdf', [RespaldosController::class, 'pdf']);
        Route::middleware('rol.visualgas:ADMINISTRADOR')->group(function () {
            Route::post('/respaldos', [RespaldosController::class, 'crear']);
            Route::get('/respaldos/{id}/descargar', [RespaldosController::class, 'descargar'])->whereNumber('id');
        });
    });

    /*
     * FASE F — módulo usuarios_activos: CRUD de usuarios del ámbito (A07) con
     * cuentas nuevas que arrancan con 2FA pendiente y contraseña temporal.
     */
    Route::middleware('modulo.visualgas:usuarios_activos')->group(function () {
        Route::get('/usuarios-activos', [UsuarioController::class, 'listar']);
        Route::get('/usuarios-activos/roles', [UsuarioController::class, 'roles']);
        Route::get('/usuarios-activos/pdf', [UsuarioController::class, 'pdf']);
        Route::post('/usuarios-activos', [UsuarioController::class, 'crear']);
        Route::put('/usuarios-activos/{usuarioId}', [UsuarioController::class, 'editar']);
        Route::post('/usuarios-activos/{usuarioId}/estado', [UsuarioController::class, 'cambiarEstado']);
    });

    /*
     * FASE 3 — módulo gestion_clientes: CRUD de clientes (cuentas por cobrar).
     * OPERADOR y AUXILIAR tienen el módulo por la matriz rol_modulos.
     */
    Route::middleware('modulo.visualgas:gestion_clientes')->group(function () {
        Route::get('/clientes', [ClientesController::class, 'listar']);
        Route::get('/clientes/catalogos', [ClientesController::class, 'catalogos']);
        Route::post('/clientes', [ClientesController::class, 'crear']);
        Route::put('/clientes/{id}', [ClientesController::class, 'editar'])->whereNumber('id');
        Route::delete('/clientes/{id}', [ClientesController::class, 'eliminar'])->whereNumber('id');
    });

    /*
     * Módulo gestion_cobros — CUENTAS POR COBRAR (cartera):
     * documentos de venta (FA/ND) + transacciones (cobros y ajustes).
     * OPERADOR tiene el módulo por la matriz rol_modulos.
     */
    Route::middleware('modulo.visualgas:gestion_cobros')->group(function () {
        Route::get('/cxc', [CxcController::class, 'listar']);
        Route::get('/cxc/catalogos', [CxcController::class, 'catalogos']);
        Route::get('/cxc/{id}', [CxcController::class, 'detalle'])->whereNumber('id');
        Route::post('/cxc', [CxcController::class, 'crear']);
        Route::put('/cxc/{id}', [CxcController::class, 'editar'])->whereNumber('id');
        Route::delete('/cxc/{id}', [CxcController::class, 'eliminar'])->whereNumber('id');
        Route::post('/cxc/{id}/transacciones', [CxcController::class, 'registrarMovimiento'])->whereNumber('id');
    });

    /*
     * Módulo log — bitácora de eventos de seguridad (solo lectura).
     */
    Route::middleware('modulo.visualgas:log')->group(function () {
        Route::get('/log', [LogController::class, 'listar']);
        Route::get('/log/pdf', [LogController::class, 'pdf']);
    });

    /*
     * Módulo creacion_roles — roles con su matriz de módulos y permisos.
     */
    Route::middleware('modulo.visualgas:creacion_roles')->group(function () {
        Route::get('/roles', [RolesController::class, 'listar']);
        Route::post('/roles', [RolesController::class, 'crear']);
        Route::put('/roles/{id}', [RolesController::class, 'editar'])->whereNumber('id');
        Route::delete('/roles/{id}', [RolesController::class, 'eliminar'])->whereNumber('id');
    });

    /*
     * Módulo reportes — reportes de plataforma para el SUPER ADMIN.
     */
    Route::middleware('modulo.visualgas:reportes')->group(function () {
        Route::get('/reportes', [ReportesController::class, 'listar']);
        Route::get('/reportes/pdf', [ReportesController::class, 'pdf']);
    });

    /*
     * Módulo reporte_global — reporte operativo unificado (Contador, Auxiliar
     * y Operador) con filtros por sección/fechas y descarga en PDF.
     */
    Route::middleware('modulo.visualgas:reporte_global')->group(function () {
        Route::get('/reportes/global', [ReporteGlobalController::class, 'resumen']);
        Route::get('/reportes/global/pdf', [ReporteGlobalController::class, 'pdf']);
    });

    /*
     * Módulo ganancias_del_dia — ingresos reales de la plataforma
     * (pagos de suscripción aprobados) para el panel del administrador.
     */
    Route::middleware('modulo.visualgas:ganancias_del_dia')->group(function () {
        Route::get('/ganancias-del-dia', [DashboardController::class, 'gananciasDia']);
    });

    /*
     * FASE 4 — módulo suscripcion: SUPERVISOR ve la propia; ADMINISTRADOR
     * (SUPER ADMIN) gestiona todas y aprueba/rechaza los pagos pendientes.
     */
    Route::middleware('modulo.visualgas:suscripcion')->group(function () {
        Route::get('/suscripciones', [SuscripcionController::class, 'listar']);
        Route::get('/suscripciones/pagos/{pagoId}/comprobante', [
            SuscripcionController::class, 'comprobante',
        ])->whereNumber('pagoId');
        Route::middleware('rol.visualgas:ADMINISTRADOR')->group(function () {
            Route::post('/suscripciones/pagos/{pagoId}/confirmar', [
                SuscripcionController::class, 'confirmar',
            ])->whereNumber('pagoId');
            Route::post('/suscripciones/pagos/{pagoId}/rechazar', [
                SuscripcionController::class, 'rechazar',
            ])->whereNumber('pagoId');
        });
    });

    /* ================================================================
     * MÓDULO CONTABLE (contador) — datos reales del módulo contabilidad.
     * Cada endpoint queda protegido por su propio código de módulo.
     * ================================================================ */
    Route::middleware('modulo.visualgas:plan_cuentas')->group(function () {
        Route::get('/contabilidad/plan-cuentas', [ContabilidadController::class, 'planCuentas']);
        Route::post('/contabilidad/plan-cuentas', [ContabilidadController::class, 'crearCuenta']);
        Route::put('/contabilidad/plan-cuentas/{id}', [ContabilidadController::class, 'editarCuenta'])->whereNumber('id');
        Route::delete('/contabilidad/plan-cuentas/{id}', [ContabilidadController::class, 'darDeBajaCuenta'])->whereNumber('id');
    Route::get('/contabilidad/configuracion', [ContabilidadController::class, 'configuracion']);
    Route::put('/contabilidad/configuracion', [ContabilidadController::class, 'actualizarConfiguracion']);
    });
    Route::middleware('modulo.visualgas:libro_contable')->group(function () {
        Route::get('/contabilidad/libro', [ContabilidadController::class, 'libro']);
    });
    Route::middleware('modulo.visualgas:periodos_contables')->group(function () {
        Route::get('/contabilidad/periodos', [ContabilidadController::class, 'periodos']);
        Route::post('/contabilidad/periodos', [ContabilidadController::class, 'crearPeriodo']);
        Route::post('/contabilidad/periodos/{id}/cerrar', [ContabilidadController::class, 'cerrarPeriodo'])->whereNumber('id');
    });
    Route::middleware('modulo.visualgas:comprobantes')->group(function () {
    Route::get('/contabilidad/comprobantes', [ContabilidadController::class, 'comprobantes']);
    Route::post('/contabilidad/comprobantes', [ContabilidadController::class, 'crearComprobante']);
    Route::get('/contabilidad/comprobantes/{id}', [ContabilidadController::class, 'detalleComprobante'])->whereNumber('id');
    Route::put('/contabilidad/comprobantes/{id}', [ContabilidadController::class, 'editarComprobante'])->whereNumber('id');
        Route::post('/contabilidad/comprobantes/{id}/contabilizar', [ContabilidadController::class, 'contabilizarComprobante'])->whereNumber('id');
        Route::post('/contabilidad/comprobantes/{id}/anular', [ContabilidadController::class, 'anularComprobante'])->whereNumber('id');
    });
    Route::middleware('modulo.visualgas:reportes_contables')->group(function () {
        Route::get('/contabilidad/reportes', [ContabilidadController::class, 'reportes']);
    });
    Route::middleware('modulo.visualgas:descarga_reportes')->group(function () {
        Route::get('/contabilidad/descarga', [ContabilidadController::class, 'descarga']);
    });
    Route::middleware('modulo.visualgas:graficos_estadisticos')->group(function () {
        Route::get('/contabilidad/estadisticas', [ContabilidadController::class, 'estadisticas']);
    });

    /* ================================================================
     * MÓDULOS OPERATIVOS COMPLETADOS (24/11)
     * ================================================================ */

    /* Estadísticas del sistema. */
    Route::middleware('modulo.visualgas:estadisticas')->group(function () {
        Route::get('/estadisticas', [EstadisticasController::class, 'resumen']);
    });

    /* Ventas: reutiliza documento_venta + transacciones (misma data que CxC). */
    Route::middleware('modulo.visualgas:gestion_ventas')->group(function () {
        Route::get('/ventas', [CxcController::class, 'listar']);
        Route::get('/ventas/catalogos', [CxcController::class, 'catalogos']);
        Route::get('/ventas/{id}', [CxcController::class, 'detalle'])->whereNumber('id');
        Route::post('/ventas', [CxcController::class, 'crear']);
        Route::put('/ventas/{id}', [CxcController::class, 'editar'])->whereNumber('id');
        Route::delete('/ventas/{id}', [CxcController::class, 'eliminar'])->whereNumber('id');
    });

    /* Caja: cada módulo opera su propio tipo de movimiento. */
    Route::middleware('modulo.visualgas:registro_ingresos')->group(function () {
        Route::get('/caja/ingresos', [CajaController::class, 'ingresos']);
        Route::post('/caja/ingresos', [CajaController::class, 'crearIngreso']);
    });
    Route::middleware('modulo.visualgas:registro_egresos')->group(function () {
        Route::get('/caja/egresos', [CajaController::class, 'egresos']);
        Route::post('/caja/egresos', [CajaController::class, 'crearEgreso']);
    });

    /* Consultas de sólo lectura. */
    Route::middleware('modulo.visualgas:consulta_actividades')->group(function () {
        Route::get('/consulta-actividades', [ConsultasController::class, 'actividades']);
    });
    Route::middleware('modulo.visualgas:consulta_informacion')->group(function () {
        Route::get('/consulta-informacion', [ConsultasController::class, 'informacion']);
    });
    Route::middleware('modulo.visualgas:consulta_ventas')->group(function () {
        Route::get('/consulta-ventas', [CxcController::class, 'listar']);
    });
    Route::middleware('modulo.visualgas:consulta_cobros')->group(function () {
        Route::get('/consulta-cobros', [ConsultasController::class, 'cobros']);
    });
    Route::middleware('modulo.visualgas:consulta_comprobantes')->group(function () {
        Route::get('/consulta-comprobantes', [ConsultasController::class, 'comprobantes']);
        Route::get('/consulta-comprobantes/{id}', [ConsultasController::class, 'comprobanteDetalle'])->whereNumber('id');
    });

    /* Registro de operaciones autorizadas. */
    Route::middleware('modulo.visualgas:registro_operaciones_autorizadas')->group(function () {
        Route::get('/operaciones-autorizadas', [OperacionesAutorizadasController::class, 'listar']);
        Route::post('/operaciones-autorizadas', [OperacionesAutorizadasController::class, 'crear']);
    });

    /* Inventario: productos, stock y movimientos. */
    Route::middleware('modulo.visualgas:inventario')->group(function () {
        Route::get('/inventario', [InventarioController::class, 'listar']);
        Route::get('/inventario/movimientos', [InventarioController::class, 'movimientos']);
        Route::post('/inventario/productos', [InventarioController::class, 'crearProducto']);
        Route::put('/inventario/productos/{id}', [InventarioController::class, 'editarProducto'])->whereNumber('id');
        Route::delete('/inventario/productos/{id}', [InventarioController::class, 'desactivarProducto'])->whereNumber('id');
        Route::post('/inventario/movimientos', [InventarioController::class, 'crearMovimiento']);
    });

    /* Módulos comerciales del contador (29/11). */
    Route::middleware('modulo.visualgas:proveedores')->group(function () {
        Route::get('/proveedores', [ComercialController::class, 'listarProveedores']);
        Route::post('/proveedores', [ComercialController::class, 'crearProveedor']);
        Route::put('/proveedores/{id}', [ComercialController::class, 'editarProveedor'])->whereNumber('id');
        Route::delete('/proveedores/{id}', [ComercialController::class, 'eliminarProveedor'])->whereNumber('id');
    });
    Route::middleware('modulo.visualgas:compras')->group(function () {
        Route::get('/compras', [ComercialController::class, 'listarCompras']);
        Route::post('/compras', [ComercialController::class, 'crearCompra']);
        Route::put('/compras/{id}', [ComercialController::class, 'editarCompra'])->whereNumber('id');
        Route::delete('/compras/{id}', [ComercialController::class, 'eliminarCompra'])->whereNumber('id');
    });
    Route::middleware('modulo.visualgas:cuentas_por_pagar')->group(function () {
        Route::get('/cuentas-por-pagar', [ComercialController::class, 'listarCxp']);
        Route::post('/cuentas-por-pagar', [ComercialController::class, 'crearCxp']);
        Route::put('/cuentas-por-pagar/{id}', [ComercialController::class, 'editarCxp'])->whereNumber('id');
        Route::delete('/cuentas-por-pagar/{id}', [ComercialController::class, 'eliminarCxp'])->whereNumber('id');
        Route::post('/cuentas-por-pagar/{id}/pagos', [ComercialController::class, 'registrarPagoCxp'])->whereNumber('id');
    });
    Route::middleware('modulo.visualgas:cajas_bancos')->group(function () {
        Route::get('/cajas-bancos', [ComercialController::class, 'listarCajas']);
        Route::post('/cajas-bancos', [ComercialController::class, 'crearCaja']);
        Route::put('/cajas-bancos/{id}', [ComercialController::class, 'editarCaja'])->whereNumber('id');
        Route::delete('/cajas-bancos/{id}', [ComercialController::class, 'eliminarCaja'])->whereNumber('id');
        Route::get('/cajas-bancos/{id}/movimientos', [ComercialController::class, 'listarMovimientosCaja'])->whereNumber('id');
        Route::post('/cajas-bancos/{id}/movimientos', [ComercialController::class, 'crearMovimientoCaja'])->whereNumber('id');
    });

    /* Empresa: información empresarial autorizada (Supervisor). */
    Route::middleware('modulo.visualgas:empresa')->group(function () {
        Route::get('/empresa', [EmpresaController::class, 'mostrar']);
        Route::put('/empresa', [EmpresaController::class, 'actualizar']);
    });
});
