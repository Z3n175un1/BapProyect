import type { ModuleLink, ModuleSlug } from '../types/dashboard'

/**
 * MAPAS NAVEGACIONALES POR ROL (fuente real: test.rol_modulos).
 *
 * Reglas de este archivo:
 *  - Sólo se listan módulos que EXISTEN en test.modulos y están asignados al
 *    rol en test.rol_modulos (0 overrides en test.modulos_habilitados).
 *  - `estadoBd` es el estado del módulo en la BD; `estadoUi` es lo que la
 *    interfaz realmente muestra hoy. Ambos pueden diferir (ver `nota`).
 *  - `slug` sólo existe si el módulo tiene entrada en navModules (menú).
 *    Un módulo sin entrada NO aparece en el sidebar ni en la búsqueda.
 *  - Los permisos siguen siendo del backend (middlewares modulo.visualgas);
 *    este mapa es de navegación, no de seguridad.
 */

export type RolCodigo =
  | 'ADMINISTRADOR'
  | 'OPERADOR'
  | 'CONTADOR'
  | 'AUXILIAR'
  | 'SUPERVISOR'

export type ModuloCodigo =
  | 'usuarios_activos'
  | 'ganancias_del_dia'
  | 'modulos_habilitados'
  | 'contabilidad'
  | 'comprobantes'
  | 'reportes'
  | 'reporte_global'
  | 'inventario'
  | 'log'
  | 'respaldos'
  | 'estadisticas'
  | 'asistente'
  | 'creacion_roles'
  | 'libro_contable'
  | 'plan_cuentas'
  | 'periodos_contables'
  | 'reportes_contables'
  | 'descarga_reportes'
  | 'graficos_estadisticos'
  | 'registro_ingresos'
  | 'registro_egresos'
  | 'gestion_clientes'
  | 'gestion_ventas'
  | 'gestion_cobros'
  | 'consulta_actividades'
  | 'consulta_informacion'
  | 'registro_operaciones_autorizadas'
  | 'consulta_ventas'
  | 'consulta_cobros'
  | 'consulta_comprobantes'
  | 'proveedores'
  | 'compras'
  | 'cuentas_por_pagar'
  | 'cajas_bancos'
  | 'suscripcion'
  | 'configuracion'

export type EstadoModuloBd = 'ACTIVO' | 'EN_DESARROLLO'
export type EstadoModuloUi = 'Implementado' | 'Placeholder' | 'Informativo' | 'Sin vista'
export type MetodoHttp = 'GET' | 'POST' | 'PUT' | 'DELETE'

export interface ApiNav {
  metodo: MetodoHttp
  ruta: string
  restriccion?: string
}

export interface DetalleModuloNav {
  codigo: ModuloCodigo
  nombre: string
  slug?: ModuleSlug
  seccion: ModuleLink['section']
  estadoBd: EstadoModuloBd
  estadoUi: EstadoModuloUi
  ruta?: string
  api: ApiNav[]
  vistas: string[]
  restriccion?: string
  nota?: string
}

export interface SeccionNavRol {
  seccion: ModuleLink['section']
  modulos: ModuloCodigo[]
}

export interface MapaNavRol {
  codigo: RolCodigo
  nombre: string
  descripcion: string
  usuarios: number
  fuente: string
  secciones: SeccionNavRol[]
}

export interface EnlaceGlobalNav {
  label: string
  ruta: string
  detalle: string
  api?: ApiNav[]
}

/** Elementos comunes a toda sesión autenticada (no dependen de módulos). */
export const enlacesGlobales: EnlaceGlobalNav[] = [
  {
    label: 'Inicio',
    ruta: '#/',
    detalle:
      'Dashboard con indicadores reales por rol (ADMINISTRADOR: plataforma; CONTADOR: contabilidad; OPERADOR/SUPERVISOR/AUXILIAR: cartera), últimos movimientos, alertas y accesos rápidos filtrados por módulos efectivos.',
    api: [{ metodo: 'GET', ruta: '/dashboard' }],
  },
  {
    label: 'Configuración de la cuenta',
    ruta: '#/configuracion',
    detalle:
      'Mi cuenta: editar nombre y correo, elegir empresa principal, cambiar contraseña y activar 2FA. Se abre desde el ícono de ajustes y el menú de perfil del Topbar, siempre disponible con sesión.',
    api: [
      { metodo: 'POST', ruta: '/auth/perfil' },
      { metodo: 'POST', ruta: '/auth/empresa-principal' },
      { metodo: 'POST', ruta: '/auth/cambiar-contrasena' },
      { metodo: 'POST', ruta: '/auth/2fa/preparar' },
      { metodo: 'POST', ruta: '/auth/2fa/activar' },
    ],
  },
  {
    label: 'Búsqueda global',
    ruta: 'Topbar',
    detalle: 'Busca y navega sólo entre los módulos efectivos emitidos por el backend.',
  },
  {
    label: 'Notificaciones y cierre de sesión',
    ruta: 'Topbar',
    detalle:
      'Bandeja de notificaciones (datos de demostración en el cliente) y cierre de sesión (revoca el token en el backend).',
    api: [{ metodo: 'POST', ruta: '/auth/logout' }],
  },
]

/** Detalle navegacional por módulo real de la BD. */
export const catalogoNavegacion: Record<ModuloCodigo, DetalleModuloNav> = {
  usuarios_activos: {
    codigo: 'usuarios_activos',
    nombre: 'Usuarios activos',
    slug: 'usuarios-activos',
    seccion: 'General',
    estadoBd: 'ACTIVO',
    estadoUi: 'Implementado',
    ruta: '#/usuarios-activos',
    api: [
      { metodo: 'GET', ruta: '/usuarios-activos' },
      { metodo: 'GET', ruta: '/usuarios-activos/roles' },
      { metodo: 'GET', ruta: '/usuarios-activos/pdf' },
      { metodo: 'POST', ruta: '/usuarios-activos' },
      { metodo: 'PUT', ruta: '/usuarios-activos/{usuarioId}' },
      { metodo: 'POST', ruta: '/usuarios-activos/{usuarioId}/estado' },
    ],
    vistas: [
      'Listado de usuarios del ámbito con rol, empresa, estado y última sesión',
      'Crear usuario (contraseña temporal y 2FA pendiente) y editar datos/rol/empresa',
      'Baja y reactivación de cuentas (la baja cierra las sesiones abiertas)',
      'Descarga del listado en PDF',
    ],
    restriccion: 'Alcance de empresas del usuario autenticado (regla A07) + módulo habilitado.',
  },
  ganancias_del_dia: {
    codigo: 'ganancias_del_dia',
    nombre: 'Ganancias del mes',
    slug: 'ganancias-del-dia',
    seccion: 'General',
    estadoBd: 'ACTIVO',
    estadoUi: 'Implementado',
    ruta: '#/ganancias-del-dia',
    api: [{ metodo: 'GET', ruta: '/ganancias-del-dia' }],
    vistas: [
      'KPIs de ingresos del mes, ticket promedio y total histórico',
      'Pagos aprobados, pendientes y rechazados; pagos pendientes por gestionar',
      'Serie de ingresos aprobados de los últimos 6 meses',
      'Movimientos del mes y precios de referencia (mensual / anual)',
    ],
    restriccion: 'Sólo roles con el módulo asignado (hoy: Administrador).',
  },
  modulos_habilitados: {
    codigo: 'modulos_habilitados',
    nombre: 'Módulos habilitados',
    slug: 'modulos-habilitados',
    seccion: 'Sistema',
    estadoBd: 'ACTIVO',
    estadoUi: 'Implementado',
    ruta: '#/modulos-habilitados',
    api: [
      { metodo: 'GET', ruta: '/modulos/usuarios' },
      { metodo: 'GET', ruta: '/modulos/habilitados/{usuarioId}' },
      { metodo: 'GET', ruta: '/modulos/historial/{usuarioId}' },
      { metodo: 'POST', ruta: '/modulos/habilitados' },
    ],
    vistas: [
      'Selección de usuarios del ámbito administrable',
      'Matriz de módulos por usuario con interruptor habilitado/deshabilitado',
      'Bitácora de cambios (append-only: estado anterior/nuevo, admin y motivo)',
    ],
    restriccion:
      'Módulo habilitado. No permite habilitar módulos EN_DESARROLLO/INACTIVO; en desarrollo sólo se pueden deshabilitar.',
  },
  contabilidad: {
    codigo: 'contabilidad',
    nombre: 'Información contable',
    seccion: 'Contabilidad',
    estadoBd: 'ACTIVO',
    estadoUi: 'Implementado',
    ruta: '#/contabilidad',
    api: [],
    vistas: [
      'Entrada histórica del contador: redirige internamente a Plan de cuentas',
      'Sin pantalla propia; el contable real se reparte en los módulos contables',
    ],
    nota:
      'No tiene entrada en navModules: no aparece en el menú, pero se acepta la ruta y cae en #/plan-cuentas.',
  },
  comprobantes: {
    codigo: 'comprobantes',
    nombre: 'Comprobantes',
    slug: 'comprobantes',
    seccion: 'Contabilidad',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Implementado',
    ruta: '#/comprobantes',
    api: [
      { metodo: 'GET', ruta: '/contabilidad/comprobantes' },
      { metodo: 'POST', ruta: '/contabilidad/comprobantes' },
      { metodo: 'POST', ruta: '/contabilidad/comprobantes/{id}/contabilizar' },
      { metodo: 'POST', ruta: '/contabilidad/comprobantes/{id}/anular' },
    ],
    vistas: [
      'Listado con KPIs: total, borradores, contabilizados y anulados',
      'Registrar comprobante (tipo, número, fecha, glosa y líneas debe/haber)',
      'Contabilizar borradores (valida partida doble y periodo ABIERTO)',
      'Anular contabilizados con motivo obligatorio',
    ],
  },
  reportes: {
    codigo: 'reportes',
    nombre: 'Reportes',
    slug: 'reportes',
    seccion: 'Sistema',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Implementado',
    ruta: '#/reportes',
    api: [
      { metodo: 'GET', ruta: '/reportes' },
      { metodo: 'GET', ruta: '/reportes/pdf' },
    ],
    vistas: [
      'KPIs de la plataforma (empresas, suscripciones, ingresos, pagos)',
      'Ingresos mensuales y desglose por plan',
      'Estado de empresas y últimos pagos registrados',
      'Descarga del reporte completo en PDF',
    ],
    restriccion: 'Datos de plataforma; asignado a Administrador y Supervisor por matriz.',
  },
  reporte_global: {
    codigo: 'reporte_global',
    nombre: 'Reporte global',
    slug: 'reporte-global',
    seccion: 'Sistema',
    estadoBd: 'ACTIVO',
    estadoUi: 'Implementado',
    ruta: '#/reporte-global',
    api: [
      { metodo: 'GET', ruta: '/reportes/global' },
      { metodo: 'GET', ruta: '/reportes/global/pdf' },
    ],
    vistas: [
      'Filtros por sección y rango de fechas',
      'Cuentas por pagar y cuentas por cobrar con saldos',
      'Ventas, compras y cajas/bancos',
      'Estados contables (activo, pasivo, patrimonio, resultados)',
      'Descarga del reporte global en PDF',
    ],
    restriccion: 'Reporte operativo para Contador, Auxiliar y Operador.',
  },
  inventario: {
    codigo: 'inventario',
    nombre: 'Inventario',
    slug: 'inventario',
    seccion: 'Operaciones',
    estadoBd: 'ACTIVO',
    estadoUi: 'Implementado',
    ruta: '#/inventario',
    api: [
      { metodo: 'GET', ruta: '/inventario' },
      { metodo: 'POST', ruta: '/inventario/productos' },
      { metodo: 'POST', ruta: '/inventario/movimientos' },
    ],
    vistas: [
      'Productos con código, unidad y precios',
      'Stock calculado desde movimientos',
      'Alertas de stock mínimo',
    ],
  },
  proveedores: {
    codigo: 'proveedores',
    nombre: 'Proveedores',
    slug: 'proveedores',
    seccion: 'Operaciones',
    estadoBd: 'ACTIVO',
    estadoUi: 'Implementado',
    ruta: '#/proveedores',
    api: [
      { metodo: 'GET', ruta: '/proveedores' },
      { metodo: 'POST', ruta: '/proveedores' },
      { metodo: 'PUT', ruta: '/proveedores/{id}' },
      { metodo: 'DELETE', ruta: '/proveedores/{id}' },
    ],
    vistas: [
      'Catálogo con NIT, contacto y dirección',
      'Registro y edición de proveedores',
      'Activación y desactivación',
    ],
  },
  compras: {
    codigo: 'compras',
    nombre: 'Compras',
    slug: 'compras',
    seccion: 'Operaciones',
    estadoBd: 'ACTIVO',
    estadoUi: 'Implementado',
    ruta: '#/compras',
    api: [
      { metodo: 'GET', ruta: '/compras' },
      { metodo: 'POST', ruta: '/compras' },
      { metodo: 'PUT', ruta: '/compras/{id}' },
      { metodo: 'DELETE', ruta: '/compras/{id}' },
    ],
    vistas: [
      'Compras y servicios en BOB y USD',
      'Número de documento y tipo',
      'Estado pendiente o pagada',
    ],
  },
  cuentas_por_pagar: {
    codigo: 'cuentas_por_pagar',
    nombre: 'Cuentas por pagar',
    slug: 'cuentas-por-pagar',
    seccion: 'Operaciones',
    estadoBd: 'ACTIVO',
    estadoUi: 'Implementado',
    ruta: '#/cuentas-por-pagar',
    api: [
      { metodo: 'GET', ruta: '/cuentas-por-pagar' },
      { metodo: 'POST', ruta: '/cuentas-por-pagar' },
      { metodo: 'PUT', ruta: '/cuentas-por-pagar/{id}' },
      { metodo: 'DELETE', ruta: '/cuentas-por-pagar/{id}' },
      { metodo: 'POST', ruta: '/cuentas-por-pagar/{id}/pagos' },
    ],
    vistas: [
      'Cuentas con vencimiento y proveedor',
      'Pagos parciales o totales',
      'Saldo y vencidas',
    ],
  },
  cajas_bancos: {
    codigo: 'cajas_bancos',
    nombre: 'Cajas y bancos',
    slug: 'cajas-bancos',
    seccion: 'Operaciones',
    estadoBd: 'ACTIVO',
    estadoUi: 'Implementado',
    ruta: '#/cajas-bancos',
    api: [
      { metodo: 'GET', ruta: '/cajas-bancos' },
      { metodo: 'POST', ruta: '/cajas-bancos' },
      { metodo: 'PUT', ruta: '/cajas-bancos/{id}' },
      { metodo: 'DELETE', ruta: '/cajas-bancos/{id}' },
      { metodo: 'GET', ruta: '/cajas-bancos/{id}/movimientos' },
      { metodo: 'POST', ruta: '/cajas-bancos/{id}/movimientos' },
    ],
    vistas: [
      'Cajas y bancos en BOB y USD',
      'Ingresos y egresos',
      'Saldo actual desde movimientos',
    ],
  },
  log: {
    codigo: 'log',
    nombre: 'Log',
    slug: 'log',
    seccion: 'Sistema',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Implementado',
    ruta: '#/log',
    api: [
      { metodo: 'GET', ruta: '/log' },
      { metodo: 'GET', ruta: '/log/pdf' },
    ],
    vistas: [
      'Bitácora de eventos de seguridad con paginación',
      'Filtros por tipo, severidad, rango de fechas y búsqueda',
      'Descarga en PDF respetando los filtros aplicados',
    ],
  },
  respaldos: {
    codigo: 'respaldos',
    nombre: 'Respaldos',
    slug: 'respaldos',
    seccion: 'Sistema',
    estadoBd: 'ACTIVO',
    estadoUi: 'Implementado',
    ruta: '#/respaldos',
    api: [
      { metodo: 'GET', ruta: '/respaldos' },
      { metodo: 'GET', ruta: '/respaldos/pdf' },
      { metodo: 'POST', ruta: '/respaldos', restriccion: 'rol ADMINISTRADOR' },
      {
        metodo: 'GET',
        ruta: '/respaldos/{id}/descargar',
        restriccion: 'rol ADMINISTRADOR',
      },
    ],
    vistas: [
      'Historial de respaldos con fechas, tamaños y estados',
      'KPIs de último respaldo y resumen por estado',
      'Búsqueda por nombre o descripción',
      'Crear respaldo y descargar archivo .dump (sólo Administrador)',
      'Descarga del reporte de respaldos en PDF',
    ],
  },
  estadisticas: {
    codigo: 'estadisticas',
    nombre: 'Estadísticas',
    slug: 'estadisticas',
    seccion: 'Sistema',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Placeholder',
    ruta: '#/estadisticas',
    api: [],
    vistas: [
      'Alcance planificado: indicadores generales y de utilización',
      'Gráficos de actividad y análisis de cuentas por cobrar/pagar',
      'Presupuestos, proyecciones y reportes dinámicos',
    ],
    nota:
      'Los gráficos contables reales están en Gráficos estadísticos (módulo contable).',
  },
  asistente: {
    codigo: 'asistente',
    nombre: 'Asistente inteligente',
    slug: 'asistente',
    seccion: 'General',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Informativo',
    ruta: '#/asistente',
    api: [],
    vistas: ['Cartel informativo COMING SOON 2028'],
    nota: 'Asignado sólo al Administrador.',
  },
  creacion_roles: {
    codigo: 'creacion_roles',
    nombre: 'Creación de roles',
    slug: 'creacion-roles',
    seccion: 'Sistema',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Implementado',
    ruta: '#/creacion-roles',
    api: [
      { metodo: 'GET', ruta: '/roles' },
      { metodo: 'POST', ruta: '/roles' },
      { metodo: 'PUT', ruta: '/roles/{id}' },
      { metodo: 'DELETE', ruta: '/roles/{id}' },
    ],
    vistas: [
      'Listado de roles con detalle de módulos',
      'Crear rol (código, nombre, descripción) y editar su matriz de módulos',
      'Eliminar roles sin usuarios asignados',
    ],
  },
  libro_contable: {
    codigo: 'libro_contable',
    nombre: 'Libro contable',
    slug: 'libro-contable',
    seccion: 'Contabilidad',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Implementado',
    ruta: '#/libro-contable',
    api: [{ metodo: 'GET', ruta: '/contabilidad/libro' }],
    vistas: [
      'Libro diario con comprobantes contabilizados (comprobante, fecha, periodo, glosa, cuenta, debe/haber)',
      'Libro mayor con saldos por cuenta (total debe, total haber, saldo)',
    ],
  },
  plan_cuentas: {
    codigo: 'plan_cuentas',
    nombre: 'Plan de cuentas',
    slug: 'plan-cuentas',
    seccion: 'Contabilidad',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Implementado',
    ruta: '#/plan-cuentas',
    api: [
      { metodo: 'GET', ruta: '/contabilidad/plan-cuentas' },
      { metodo: 'POST', ruta: '/contabilidad/plan-cuentas' },
      { metodo: 'PUT', ruta: '/contabilidad/plan-cuentas/{id}' },
      { metodo: 'DELETE', ruta: '/contabilidad/plan-cuentas/{id}' },
    ],
    vistas: [
      'Plan jerárquico con saldos del libro y totales por tipo (ACTIVO, INGRESO, GASTO…)',
      'Adicionar cuenta (código, nombre, tipo, naturaleza, nivel)',
      'Editar cuenta',
      'Dar de baja (estado INACTIVA); las agrupadoras de nivel 1 no se dan de baja',
    ],
  },
  periodos_contables: {
    codigo: 'periodos_contables',
    nombre: 'Periodos contables',
    slug: 'periodos-contables',
    seccion: 'Contabilidad',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Implementado',
    ruta: '#/periodos-contables',
    api: [
      { metodo: 'GET', ruta: '/contabilidad/periodos' },
      { metodo: 'POST', ruta: '/contabilidad/periodos' },
      { metodo: 'POST', ruta: '/contabilidad/periodos/{id}/cerrar' },
    ],
    vistas: [
      'KPIs: periodo abierto, periodos cerrados y empresas con periodos',
      'Listado con vigencia, estado, comprobantes contabilizados y cuadratura',
      'Abrir periodo (nombre y rango de fechas; no admite solapamientos)',
      'Cerrar periodo (irreversible; exige que no queden borradores)',
    ],
  },
  reportes_contables: {
    codigo: 'reportes_contables',
    nombre: 'Reportes contables',
    slug: 'reportes-contables',
    seccion: 'Contabilidad',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Implementado',
    ruta: '#/reportes-contables',
    api: [{ metodo: 'GET', ruta: '/contabilidad/reportes' }],
    vistas: [
      'Resumen de estado de resultados (ingresos, gastos, resultado)',
      'Resumen de balance general (activo, pasivo, patrimonio)',
      'Balance de comprobación (debe, haber, saldos deudor/acreedor)',
      'Estado de resultados detallado por cuenta',
    ],
  },
  descarga_reportes: {
    codigo: 'descarga_reportes',
    nombre: 'Descarga de reportes',
    slug: 'descarga-reportes',
    seccion: 'Contabilidad',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Implementado',
    ruta: '#/descarga-reportes',
    api: [{ metodo: 'GET', ruta: '/contabilidad/descarga' }],
    vistas: [
      'Exportar CSV: balance de comprobación',
      'Exportar CSV: estado de resultados',
      'Exportar CSV: balance general',
      'Exportar CSV: resumen de resultados',
    ],
  },
  graficos_estadisticos: {
    codigo: 'graficos_estadisticos',
    nombre: 'Gráficos estadísticos',
    slug: 'graficos-estadisticos',
    seccion: 'Contabilidad',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Implementado',
    ruta: '#/graficos-estadisticos',
    api: [{ metodo: 'GET', ruta: '/contabilidad/estadisticas' }],
    vistas: [
      'KPIs de ingresos, gastos y resultado',
      'Gráfico de ingresos vs gastos mensuales',
      'Cuentas con mayor volumen de movimientos',
      'Saldos por tipo de cuenta',
    ],
  },
  registro_ingresos: {
    codigo: 'registro_ingresos',
    nombre: 'Registro de ingresos',
    slug: 'registro-ingresos',
    seccion: 'Operaciones',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Placeholder',
    ruta: '#/registro-ingresos',
    api: [],
    vistas: ['Alcance planificado: registrar ingresos operativos del día'],
  },
  registro_egresos: {
    codigo: 'registro_egresos',
    nombre: 'Registro de egresos',
    slug: 'registro-egresos',
    seccion: 'Operaciones',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Placeholder',
    ruta: '#/registro-egresos',
    api: [],
    vistas: ['Alcance planificado: registrar egresos operativos del día'],
  },
  gestion_clientes: {
    codigo: 'gestion_clientes',
    nombre: 'Gestión de clientes',
    slug: 'gestion-clientes',
    seccion: 'Operaciones',
    estadoBd: 'ACTIVO',
    estadoUi: 'Implementado',
    ruta: '#/gestion-clientes',
    api: [
      { metodo: 'GET', ruta: '/clientes' },
      { metodo: 'GET', ruta: '/clientes/catalogos' },
      { metodo: 'POST', ruta: '/clientes' },
      { metodo: 'PUT', ruta: '/clientes/{id}' },
      { metodo: 'DELETE', ruta: '/clientes/{id}' },
    ],
    vistas: [
      'KPIs de cartera de clientes y búsqueda por razón social, documento o correo',
      'Registrar cliente (razón social, tipo/número de documento, contacto)',
      'Editar cliente',
      'Eliminar cliente con confirmación (unicidad tipo + número validada en backend)',
    ],
  },
  gestion_ventas: {
    codigo: 'gestion_ventas',
    nombre: 'Gestión de ventas',
    slug: 'gestion-ventas',
    seccion: 'Operaciones',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Placeholder',
    ruta: '#/gestion-ventas',
    api: [],
    vistas: ['Alcance planificado: facturas, notas de débito y documentos de venta'],
  },
  gestion_cobros: {
    codigo: 'gestion_cobros',
    nombre: 'Gestión de cobros',
    slug: 'gestion-cobros',
    seccion: 'Operaciones',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Implementado',
    ruta: '#/gestion-cobros',
    api: [
      { metodo: 'GET', ruta: '/cxc' },
      { metodo: 'GET', ruta: '/cxc/catalogos' },
      { metodo: 'GET', ruta: '/cxc/{id}' },
      { metodo: 'POST', ruta: '/cxc' },
      { metodo: 'PUT', ruta: '/cxc/{id}' },
      { metodo: 'DELETE', ruta: '/cxc/{id}' },
      { metodo: 'POST', ruta: '/cxc/{id}/transacciones' },
    ],
    vistas: [
      'KPIs de cartera por moneda y antigüedad de documentos',
      'Listado de documentos de venta (FA/ND) con saldo y estado',
      'Crear, editar y eliminar documentos de venta',
      'Registrar cobros parciales/totales, cargos y ajustes (+/−)',
      'Historial de movimientos por documento',
    ],
  },
  consulta_actividades: {
    codigo: 'consulta_actividades',
    nombre: 'Consulta de actividades',
    slug: 'consulta-actividades',
    seccion: 'Operaciones',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Placeholder',
    ruta: '#/consulta-actividades',
    api: [],
    vistas: ['Alcance planificado: consultar actividades operativas registradas'],
  },
  consulta_informacion: {
    codigo: 'consulta_informacion',
    nombre: 'Consulta de información',
    slug: 'consulta-informacion',
    seccion: 'Consultas',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Placeholder',
    ruta: '#/consulta-informacion',
    api: [],
    vistas: ['Alcance planificado: consulta general de información del sistema'],
  },
  registro_operaciones_autorizadas: {
    codigo: 'registro_operaciones_autorizadas',
    nombre: 'Registro de operaciones autorizadas',
    slug: 'registro-operaciones-autorizadas',
    seccion: 'Consultas',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Placeholder',
    ruta: '#/registro-operaciones-autorizadas',
    api: [],
    vistas: [
      'Alcance planificado: registrar operaciones previamente autorizadas',
    ],
  },
  consulta_ventas: {
    codigo: 'consulta_ventas',
    nombre: 'Consulta de ventas',
    slug: 'consulta-ventas',
    seccion: 'Consultas',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Placeholder',
    ruta: '#/consulta-ventas',
    api: [],
    vistas: ['Alcance planificado: consultar ventas y documentos emitidos'],
  },
  consulta_cobros: {
    codigo: 'consulta_cobros',
    nombre: 'Consulta de cobros',
    slug: 'consulta-cobros',
    seccion: 'Consultas',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Placeholder',
    ruta: '#/consulta-cobros',
    api: [],
    vistas: ['Alcance planificado: consultar cobros y pagos registrados'],
  },
  consulta_comprobantes: {
    codigo: 'consulta_comprobantes',
    nombre: 'Consulta de comprobantes',
    slug: 'consulta-comprobantes',
    seccion: 'Consultas',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Placeholder',
    ruta: '#/consulta-comprobantes',
    api: [],
    vistas: ['Alcance planificado: consultar comprobantes contables'],
  },
  suscripcion: {
    codigo: 'suscripcion',
    nombre: 'Suscripción',
    slug: 'suscripcion',
    seccion: 'Sistema',
    estadoBd: 'ACTIVO',
    estadoUi: 'Implementado',
    ruta: '#/suscripcion',
    api: [
      { metodo: 'GET', ruta: '/suscripciones' },
      { metodo: 'GET', ruta: '/suscripciones/pagos/{pagoId}/comprobante' },
      {
        metodo: 'POST',
        ruta: '/suscripciones/pagos/{pagoId}/confirmar',
        restriccion: 'rol ADMINISTRADOR',
      },
      {
        metodo: 'POST',
        ruta: '/suscripciones/pagos/{pagoId}/rechazar',
        restriccion: 'rol ADMINISTRADOR',
      },
    ],
    vistas: [
      'Administrador: todas las suscripciones y pagos pendientes',
      'Aprobar o rechazar pagos (sólo Administrador)',
      'Supervisor: plan, estado, vigencia e historial de su propia suscripción',
      'Descargar comprobante de pago',
    ],
    restriccion:
      'La lectura exige el módulo; confirmar/rechazar exige además rol ADMINISTRADOR.',
  },
  configuracion: {
    codigo: 'configuracion',
    nombre: 'Configuración',
    slug: 'configuracion',
    seccion: 'Sistema',
    estadoBd: 'EN_DESARROLLO',
    estadoUi: 'Implementado',
    ruta: '#/configuracion',
    api: [
      { metodo: 'POST', ruta: '/auth/perfil' },
      { metodo: 'POST', ruta: '/auth/empresa-principal' },
      { metodo: 'POST', ruta: '/auth/cambiar-contrasena' },
      { metodo: 'POST', ruta: '/auth/2fa/preparar' },
      { metodo: 'POST', ruta: '/auth/2fa/activar' },
    ],
    vistas: [
      'Editar ficha de la cuenta: nombre y correo',
      'Seleccionar empresa principal entre las asignadas',
      'Cambiar contraseña',
      'Activar el segundo factor (2FA/TOTP)',
    ],
    restriccion:
      'La pantalla de cuenta sólo exige sesión y se abre desde el Topbar para cualquier rol. Como entrada de menú sólo aparece si `configuracion` está en los módulos efectivos (hoy: Supervisor).',
    nota:
      'El módulo está EN_DESARROLLO en la BD y su descripción apunta a una configuración general futura; la ruta actual ya renderiza la configuración real de la cuenta.',
  },
}

/**
 * Matriz real por rol (test.rol_modulos, 44 asignaciones).
 * El orden de cada sección sigue el orden del catálogo navModules.
 */
export const mapasNavegacionPorRol: Record<RolCodigo, MapaNavRol> = {
  ADMINISTRADOR: {
    codigo: 'ADMINISTRADOR',
    nombre: 'Administrador',
    descripcion:
      'Administra usuarios, empresas, módulos habilitados y la configuración general del sistema.',
    usuarios: 1,
    fuente: 'test.rol_modulos (rol_id=1)',
    secciones: [
      {
        seccion: 'General',
        modulos: ['asistente', 'usuarios_activos', 'ganancias_del_dia'],
      },
      {
        seccion: 'Sistema',
        modulos: [
          'modulos_habilitados',
          'respaldos',
          'estadisticas',
          'reportes',
          'creacion_roles',
          'log',
          'suscripcion',
        ],
      },
      { seccion: 'Operaciones', modulos: ['inventario'] },
    ],
  },
  OPERADOR: {
    codigo: 'OPERADOR',
    nombre: 'Operador',
    descripcion:
      'Ejecuta operaciones del día a día (módulos operativos habilitados por el administrador).',
    usuarios: 4,
    fuente: 'test.rol_modulos (rol_id=2)',
    secciones: [
      {
        seccion: 'Operaciones',
        modulos: [
          'inventario',
          'registro_ingresos',
          'registro_egresos',
          'gestion_clientes',
          'gestion_ventas',
          'gestion_cobros',
          'consulta_actividades',
        ],
      },
      { seccion: 'Sistema', modulos: ['reporte_global'] },
    ],
  },
  CONTADOR: {
    codigo: 'CONTADOR',
    nombre: 'Contador',
    descripcion:
      'Gestiona contabilidad, comprobantes y consultas financieras de la empresa.',
    usuarios: 1,
    fuente: 'test.rol_modulos (rol_id=3)',
    secciones: [
      {
        seccion: 'Contabilidad',
        modulos: [
          'contabilidad',
          'libro_contable',
          'plan_cuentas',
          'periodos_contables',
          'comprobantes',
          'reportes_contables',
          'descarga_reportes',
          'graficos_estadisticos',
          'reporte_global',
        ],
      },
      {
        seccion: 'Operaciones',
        modulos: [
          'gestion_clientes',
          'gestion_cobros',
          'gestion_ventas',
          'inventario',
          'proveedores',
          'compras',
          'cuentas_por_pagar',
          'cajas_bancos',
        ],
      },
    ],
  },
  AUXILIAR: {
    codigo: 'AUXILIAR',
    nombre: 'Gerente',
    descripcion:
      'Supervisa resultados, revisa reportes, estadísticas y auditoría.',
    usuarios: 0,
    fuente: 'test.rol_modulos (rol_id=4)',
    secciones: [
      { seccion: 'Operaciones', modulos: ['gestion_clientes'] },
      {
        seccion: 'Consultas',
        modulos: [
          'consulta_informacion',
          'registro_operaciones_autorizadas',
          'consulta_ventas',
          'consulta_cobros',
          'consulta_comprobantes',
        ],
      },
      { seccion: 'Sistema', modulos: ['reporte_global'] },
    ],
  },
  SUPERVISOR: {
    codigo: 'SUPERVISOR',
    nombre: 'Supervisor',
    descripcion:
      'Administra el uso de VisualGas dentro de la empresa que contrata el servicio.',
    usuarios: 3,
    fuente: 'test.rol_modulos (rol_id=5)',
    secciones: [
      { seccion: 'General', modulos: ['usuarios_activos'] },
      {
        seccion: 'Sistema',
        modulos: [
          'reportes',
          'log',
          'estadisticas',
          'creacion_roles',
          'suscripcion',
          'configuracion',
        ],
      },
      { seccion: 'Operaciones', modulos: ['consulta_actividades'] },
      { seccion: 'Consultas', modulos: ['consulta_ventas', 'consulta_cobros'] },
    ],
  },
}

/** Módulos (código BD) asignados a un rol, en orden de menú. */
export function modulosDelRol(codigo: RolCodigo): ModuloCodigo[] {
  return mapasNavegacionPorRol[codigo].secciones.flatMap((s) => s.modulos)
}

export function detalleDeModulo(codigo: ModuloCodigo): DetalleModuloNav {
  return catalogoNavegacion[codigo]
}

/* ===================================================================== */
/* ÁRBOLES NAVEGACIONALES POR ROL (Figuras 35–38, doc. 0018)             */
/* ===================================================================== */

/**
 * Jerarquía: Rol → Dashboard / Módulo principal → Submódulo → Vista → Acción.
 *
 * `estado` describe la situación REAL:
 *  - Implementado   : existe en la UI y su API.
 *  - Pendiente      : módulo/asignación existe pero la vista es placeholder.
 *  - No implementado: la figura lo muestra, pero no existe en el sistema.
 *  - No asignado    : la funcionalidad existe, pero el rol no la tiene en
 *                     test.rol_modulos (los permisos NO se modifican aquí).
 *  - Informativo    : pantalla informativa (Asistente 2028).
 */
export type EstadoNodo =
  | 'Implementado'
  | 'Pendiente'
  | 'No implementado'
  | 'No asignado'
  | 'Informativo'

export type TipoNodo = 'dashboard' | 'modulo' | 'submodulo' | 'vista' | 'accion'

export interface NodoNav {
  label: string
  tipo: TipoNodo
  estado: EstadoNodo
  ruta?: string
  api?: string[]
  modulo?: ModuloCodigo
  nota?: string
  hijos?: NodoNav[]
}

export interface ArbolNavRol {
  rol: RolCodigo
  rolDocumento: string
  figura: string
  ubicacion: string
  resumen: string
  usuarios: number
  modulosAsignados: ModuloCodigo[]
  arbol: NodoNav[]
  diferencias: string[]
  pendientes: string[]
}

function nodo(
  label: string,
  tipo: TipoNodo,
  estado: EstadoNodo,
  extra: Partial<Pick<NodoNav, 'ruta' | 'api' | 'modulo' | 'nota' | 'hijos'>> = {},
): NodoNav {
  return { label, tipo, estado, ...extra }
}

/** Documento de referencia de los cuatro mapas. */
export const documentoMapasNavegacionales = {
  archivo: 'ProyectoSistemaBap_0018.pdf',
  apartado: '5.3. Fase 4 ICONIX — Implementación',
  figuras: [
    '5.3.8. Figura 35 — Mapa Navegacional del Sistema - Administrativo (pág. 59)',
    '5.3.9. Figura 36 — Mapa Navegacional del Sistema - Operador (pág. 60)',
    '5.3.10. Figura 37 — Mapa Navegacional del Sistema - Contador (pág. 61)',
    '5.3.11. Figura 38 — Mapa Navegacional del Sistema - Auxiliar (pág. 62)',
  ],
} as const

export const arbolesNavegacionPorRol: Record<RolCodigo, ArbolNavRol> = {
  /* =================================================================== */
  /* ADMINISTRATIVO — Figura 35                                           */
  /* =================================================================== */
  ADMINISTRADOR: {
    rol: 'ADMINISTRADOR',
    rolDocumento: 'Administrativo',
    figura: 'Figura 35 — Diagrama navegacional caso administración',
    ubicacion: '5.3.8 (pág. 59 del documento)',
    resumen:
      'Dashboard administrativo + Gestión de roles, Asistente, Usuarios activos, Ganancias del mes, Módulos habilitados, Respaldo, Estadísticas y Reportes (acciones realizadas).',
    usuarios: 1,
    modulosAsignados: modulosDelRol('ADMINISTRADOR'),
    arbol: [
      nodo('Dashboard Administrador', 'dashboard', 'Implementado', {
        ruta: '#/',
        api: ['GET /dashboard'],
        nota: 'Vista de plataforma: empresas, suscripciones, ingresos, usuarios y pagos.',
        hijos: [
          nodo('Vista principal', 'vista', 'Implementado'),
          nodo('Indicadores de la plataforma', 'vista', 'Implementado'),
          nodo('Últimos pagos y alertas', 'vista', 'Implementado'),
          nodo('Accesos rápidos filtrados por módulos', 'accion', 'Implementado'),
        ],
      }),
      nodo('Gestión de roles', 'modulo', 'Implementado', {
        ruta: '#/creacion-roles',
        modulo: 'creacion_roles',
        hijos: [
          nodo('Ver roles registrados', 'vista', 'Implementado', { api: ['GET /roles'] }),
          nodo('Implementar nuevos roles', 'accion', 'Implementado', { api: ['POST /roles'] }),
          nodo('Editar rol', 'accion', 'Implementado', { api: ['PUT /roles/{id}'] }),
          nodo('Eliminar rol', 'accion', 'Implementado', {
            api: ['DELETE /roles/{id}'],
            nota: 'Responde 409 si el rol tiene usuarios asignados.',
          }),
          nodo('Administrar permisos de los roles', 'submodulo', 'Implementado', {
            nota: 'Matriz de módulos del rol; la sección de permisos se oculta si test.permisos está vacía.',
          }),
        ],
      }),
      nodo('Asistente', 'modulo', 'Informativo', {
        ruta: '#/asistente',
        modulo: 'asistente',
        nota: 'Pantalla informativa: el asistente conversacional está programado para 2028.',
        hijos: [
          nodo('Consultas contables en lenguaje natural', 'vista', 'Pendiente'),
          nodo('Generación de PDF/XLS desde el asistente', 'accion', 'Pendiente'),
        ],
      }),
      nodo('Usuarios activos', 'modulo', 'Implementado', {
        ruta: '#/usuarios-activos',
        modulo: 'usuarios_activos',
        hijos: [
          nodo('Ver información de usuarios', 'vista', 'Implementado', {
            api: ['GET /usuarios-activos'],
          }),
          nodo('Ver cantidad de usuarios', 'vista', 'Implementado', {
            nota: 'Conteos de usuarios activos/inactivos en listado y dashboard.',
          }),
          nodo('Ver monto pagado', 'vista', 'No implementado', {
            nota: 'La API de usuarios no expone montos; los ingresos están en Ganancias del día y Suscripción.',
          }),
          nodo('Crear usuario', 'accion', 'Implementado', { api: ['POST /usuarios-activos'] }),
          nodo('Editar usuario', 'accion', 'Implementado', {
            api: ['PUT /usuarios-activos/{usuarioId}'],
          }),
          nodo('Baja / reactivación de cuenta', 'accion', 'Implementado', {
            api: ['POST /usuarios-activos/{usuarioId}/estado'],
          }),
          nodo('Descargar listado en PDF', 'accion', 'Implementado', {
            api: ['GET /usuarios-activos/pdf'],
          }),
        ],
      }),
      nodo('Ganancias del mes', 'modulo', 'Implementado', {
        ruta: '#/ganancias-del-dia',
        modulo: 'ganancias_del_dia',
        nota: 'La UI y la figura coinciden: "Ganancias del mes" muestra ingresos, ticket promedio y movimientos del periodo.',
        hijos: [
          nodo('Ver total ganado al mes', 'vista', 'Implementado', {
            api: ['GET /ganancias-del-dia'],
          }),
          nodo('Ver cuentas que pagaron', 'vista', 'Implementado', {
            nota: 'Tabla de movimientos con empresa, plan y estado del pago.',
          }),
          nodo('Ver gráficas entre meses', 'vista', 'Implementado', {
            nota: 'Serie de ingresos aprobados de los últimos 6 meses.',
          }),
          nodo('Ver diferencia monetaria entre fechas', 'vista', 'Pendiente', {
            nota: 'El endpoint no acepta rango de fechas; solo hoy/ayer/mes/total.',
          }),
          nodo('Ver pagos aprobados, pendientes y rechazados', 'vista', 'Implementado'),
          nodo('Ver precios de referencia', 'vista', 'Implementado', {
            nota: 'Mensual Bs 3.500 / anual Bs 31.500.',
          }),
        ],
      }),
      nodo('Módulos habilitados', 'modulo', 'Implementado', {
        ruta: '#/modulos-habilitados',
        modulo: 'modulos_habilitados',
        hijos: [
          nodo('Ver cuentas con módulos habilitados', 'vista', 'Implementado', {
            api: ['GET /modulos/usuarios', 'GET /modulos/habilitados/{usuarioId}'],
          }),
          nodo('Ver estado del módulo', 'vista', 'Implementado'),
          nodo('Ver usuarios activos con el módulo', 'vista', 'Implementado'),
          nodo('Habilitar / deshabilitar módulo', 'accion', 'Implementado', {
            api: ['POST /modulos/habilitados'],
            nota: 'No permite habilitar módulos EN_DESARROLLO/INACTIVO.',
          }),
          nodo('Historial de cambios (bitácora)', 'vista', 'Implementado', {
            api: ['GET /modulos/historial/{usuarioId}'],
          }),
        ],
      }),
      nodo('Respaldo', 'modulo', 'Implementado', {
        ruta: '#/respaldos',
        modulo: 'respaldos',
        hijos: [
          nodo('Sacar respaldo de la base de datos', 'accion', 'Implementado', {
            api: ['POST /respaldos'],
            nota: 'Solo rol ADMINISTRADOR.',
          }),
          nodo('Ver fecha del respaldo', 'vista', 'Implementado'),
          nodo('Ver estado y tamaño del respaldo', 'vista', 'Implementado'),
          nodo('Ver quién realizó el respaldo', 'vista', 'No implementado', {
            nota: 'La API de respaldos no devuelve el usuario que lo ejecutó.',
          }),
          nodo('Descargar respaldo (.dump)', 'accion', 'Implementado', {
            api: ['GET /respaldos/{id}/descargar'],
          }),
          nodo('Descargar reporte de respaldos (PDF)', 'accion', 'Implementado', {
            api: ['GET /respaldos/pdf'],
          }),
        ],
      }),
      nodo('Estadísticas', 'modulo', 'Implementado', {
        ruta: '#/estadisticas',
        modulo: 'estadisticas',
        api: ['GET /estadisticas'],
        hijos: [
          nodo('Ver estado del sistema', 'vista', 'Implementado'),
          nodo('Ver salud del servidor', 'vista', 'No implementado', {
            nota: 'La API expone métricas de uso y cartera, no telemetría del servidor.',
          }),
          nodo('Ver uso del sistema', 'vista', 'Implementado'),
          nodo('Ver módulo más utilizado', 'vista', 'Implementado', {
            nota: 'Se muestra la asignación de módulos por rol.',
          }),
        ],
      }),
      nodo('Reportes (acciones realizadas)', 'modulo', 'Implementado', {
        ruta: '#/log',
        modulo: 'log',
        nota: 'En la figura, "Reportes" detalla acciones realizadas; en el sistema eso corresponde a Log.',
        hijos: [
          nodo('Ver acciones realizadas', 'vista', 'Implementado', { api: ['GET /log'] }),
          nodo('Ver usuario que realizó', 'vista', 'Implementado'),
          nodo('Ver fecha y hora', 'vista', 'Implementado'),
          nodo('Ver en qué afectó', 'vista', 'Implementado'),
          nodo('Filtrar por tipo, severidad, fechas y búsqueda', 'accion', 'Implementado'),
          nodo('Descargar bitácora en PDF', 'accion', 'Implementado', { api: ['GET /log/pdf'] }),
        ],
      }),
      nodo('Reportes de plataforma', 'modulo', 'Implementado', {
        ruta: '#/reportes',
        modulo: 'reportes',
        nota: 'No figura en la Figura 35; es un módulo real del sistema (empresas, suscripciones e ingresos).',
        hijos: [
          nodo('Resumen de empresas y suscripciones', 'vista', 'Implementado'),
          nodo('Ingresos mensuales y por plan', 'vista', 'Implementado'),
          nodo('Últimos pagos registrados', 'vista', 'Implementado'),
          nodo('Descargar reporte en PDF', 'accion', 'Implementado', { api: ['GET /reportes/pdf'] }),
        ],
      }),
      nodo('Suscripción', 'modulo', 'Implementado', {
        ruta: '#/suscripcion',
        modulo: 'suscripcion',
        nota: 'No figura en la Figura 35; es un módulo real del SUPER ADMIN.',
        hijos: [
          nodo('Ver todas las suscripciones', 'vista', 'Implementado', {
            api: ['GET /suscripciones'],
          }),
          nodo('Aprobar / rechazar pagos pendientes', 'accion', 'Implementado', {
            api: [
              'POST /suscripciones/pagos/{pagoId}/confirmar',
              'POST /suscripciones/pagos/{pagoId}/rechazar',
            ],
            nota: 'Solo rol ADMINISTRADOR.',
          }),
          nodo('Descargar comprobante de pago', 'accion', 'Implementado', {
            api: ['GET /suscripciones/pagos/{pagoId}/comprobante'],
          }),
        ],
      }),
      nodo('Inventario', 'modulo', 'Implementado', {
        ruta: '#/inventario',
        modulo: 'inventario',
        api: ['GET /inventario', 'POST /inventario/productos', 'POST /inventario/movimientos'],
        hijos: [
          nodo('Consultar productos', 'vista', 'Implementado'),
          nodo('Consultar existencias', 'vista', 'Implementado'),
          nodo('Ver movimientos de inventario', 'vista', 'Implementado'),
        ],
      }),
    ],
    diferencias: [
      'La figura usa "Ganancias del mes"; la implementación se llama "Ganancias del día" e incluye hoy/ayer/mes/total.',
      '"Respaldo" corresponde al módulo real `respaldos`.',
      'El nodo "Reportes" de la figura (acciones, usuario, fecha, en qué afectó) corresponde al módulo real `log`; el módulo `reportes` del sistema es de plataforma y no figura.',
      'La lista de la tarea menciona "Operaciones del mes"; ni la Figura 35 ni el sistema tienen ese módulo. Lo más cercano es Ganancias del día y Reportes.',
      'La figura no incluye Suscripción ni Inventario; se incorporan porque están en los permisos reales (ambos ya con vista).',
      'La figura agrupa todo bajo el nodo "Módulos"; en este árbol los módulos son nodos padre de primer nivel.',
    ],
    pendientes: [
      'Asistente conversacional (cartel 2028).',
      'Salud del servidor en Estadísticas (la API no expone telemetría).',
      'Ver quién realizó el respaldo (la API no lo expone).',
      'Ver monto pagado por usuario en Usuarios activos.',
      'Diferencia monetaria entre fechas en Ganancias.',
    ],
  },

  /* =================================================================== */
  /* OPERADOR — Figura 36                                                 */
  /* =================================================================== */
  OPERADOR: {
    rol: 'OPERADOR',
    rolDocumento: 'Operador',
    figura: 'Figura 36 — Diagrama navegacional caso usuario operador',
    ubicacion: '5.3.9 (pág. 60 del documento)',
    resumen:
      'Dashboard operador + Cuentas por cobrar/pagar, Ventas, Compras, Caja, Clientes, Proveedores, Comprobantes, Inventario y Asistente.',
    usuarios: 4,
    modulosAsignados: modulosDelRol('OPERADOR'),
    arbol: [
      nodo('Dashboard Operador', 'dashboard', 'Implementado', {
        ruta: '#/',
        api: ['GET /dashboard'],
        nota: 'Vista de cartera y clientes (DashboardController vista operador).',
        hijos: [
          nodo('Vista principal', 'vista', 'Implementado'),
          nodo('KPIs de cartera por moneda', 'vista', 'Implementado'),
          nodo('Últimos documentos de venta', 'vista', 'Implementado'),
          nodo('Alertas de vencidos y accesos rápidos', 'vista', 'Implementado'),
        ],
      }),
      nodo('Cuentas por cobrar', 'modulo', 'Implementado', {
        ruta: '#/gestion-cobros',
        modulo: 'gestion_cobros',
        nota: 'Implementado como Gestión de cobros (CxC).',
        hijos: [
          nodo('Ver cuentas por cobrar', 'vista', 'Implementado', { api: ['GET /cxc'] }),
          nodo('Registrar cuentas por cobrar', 'accion', 'Implementado', {
            api: ['POST /cxc'],
            nota: 'Documentos de venta FA/ND.',
          }),
          nodo('Consultar saldos pendientes', 'vista', 'Implementado'),
          nodo('Registrar cobro', 'accion', 'Implementado', {
            api: ['POST /cxc/{id}/transacciones'],
          }),
          nodo('Registrar cargo / ajuste', 'accion', 'Implementado', {
            api: ['POST /cxc/{id}/transacciones'],
          }),
          nodo('Historial de movimientos', 'vista', 'Implementado', { api: ['GET /cxc/{id}'] }),
        ],
      }),
      nodo('Cuentas por pagar', 'modulo', 'No implementado', {
        nota: 'La figura la incluye; el sistema no tiene módulo de cuentas por pagar.',
        hijos: [
          nodo('Ver cuentas por pagar', 'vista', 'No implementado'),
          nodo('Registrar cuentas por pagar', 'accion', 'No implementado'),
        ],
      }),
      nodo('Ventas', 'modulo', 'Implementado', {
        ruta: '#/gestion-ventas',
        modulo: 'gestion_ventas',
        api: ['GET /ventas', 'POST /ventas', 'PUT /ventas/{id}', 'DELETE /ventas/{id}'],
        hijos: [
          nodo('Ver ventas registradas', 'vista', 'Implementado'),
          nodo('Registrar ventas', 'accion', 'Implementado'),
          nodo('Consultar ventas por periodo', 'vista', 'Implementado', {
            nota: 'Filtros por fecha y estado en la cartera.',
          }),
        ],
      }),
      nodo('Compras', 'modulo', 'No implementado', {
        nota: 'La figura la incluye; no existe módulo de compras en el sistema.',
        hijos: [
          nodo('Ver compras registradas', 'vista', 'No implementado'),
          nodo('Registrar compra', 'accion', 'No implementado'),
          nodo('Consultar detalle de compra', 'vista', 'No implementado'),
        ],
      }),
      nodo('Caja', 'modulo', 'Implementado', {
        ruta: '#/registro-ingresos',
        modulo: 'registro_ingresos',
        api: ['GET /caja/ingresos', 'POST /caja/ingresos', 'GET /caja/egresos', 'POST /caja/egresos'],
        nota: 'La figura la llama "Caja"; el sistema la reparte en Registro de ingresos y Registro de egresos.',
        hijos: [
          nodo('Consultar saldo de caja', 'vista', 'Implementado'),
          nodo('Registrar ingreso y egreso', 'accion', 'Implementado', {
            nota: 'Módulos `registro_ingresos` y `registro_egresos`.',
          }),
          nodo('Consultar movimientos de caja', 'vista', 'Implementado'),
        ],
      }),
      nodo('Clientes', 'modulo', 'Implementado', {
        ruta: '#/gestion-clientes',
        modulo: 'gestion_clientes',
        hijos: [
          nodo('Ver clientes registrados', 'vista', 'Implementado', { api: ['GET /clientes'] }),
          nodo('Registrar cliente', 'accion', 'Implementado', { api: ['POST /clientes'] }),
          nodo('Editar información del cliente', 'accion', 'Implementado', {
            api: ['PUT /clientes/{id}'],
          }),
          nodo('Buscar clientes', 'accion', 'Implementado'),
          nodo('Eliminar cliente', 'accion', 'Implementado', {
            api: ['DELETE /clientes/{id}'],
            nota: 'Acción real no representada en la figura.',
          }),
        ],
      }),
      nodo('Proveedores', 'modulo', 'No implementado', {
        nota: 'La figura la incluye; no existe módulo de proveedores en el sistema.',
        hijos: [
          nodo('Ver proveedores registrados', 'vista', 'No implementado'),
          nodo('Registrar un nuevo proveedor', 'accion', 'No implementado'),
          nodo('Editar información del proveedor', 'accion', 'No implementado'),
        ],
      }),
      nodo('Comprobantes', 'modulo', 'No asignado', {
        modulo: 'comprobantes',
        nota: 'El módulo existe e está implementado para Contador; OPERADOR no lo tiene en rol_modulos.',
        hijos: [
          nodo('Consultar comprobantes', 'vista', 'No asignado'),
          nodo('Registrar comprobantes', 'accion', 'No asignado'),
          nodo('Buscar comprobante por fecha', 'vista', 'No asignado'),
        ],
      }),
      nodo('Inventario', 'modulo', 'Implementado', {
        ruta: '#/inventario',
        modulo: 'inventario',
        api: ['GET /inventario', 'POST /inventario/movimientos'],
        hijos: [
          nodo('Consultar productos', 'vista', 'Implementado'),
          nodo('Consultar existencias', 'vista', 'Implementado'),
          nodo('Ver movimientos de inventario', 'vista', 'Implementado'),
        ],
      }),
      nodo('Asistente', 'modulo', 'No asignado', {
        modulo: 'asistente',
        nota: 'La figura lo incluye; en el sistema solo Administrador tiene el módulo (y su pantalla es informativa 2028).',
        hijos: [nodo('Consultas contables', 'vista', 'No asignado')],
      }),
      nodo('Consulta de actividades', 'modulo', 'Implementado', {
        ruta: '#/consulta-actividades',
        modulo: 'consulta_actividades',
        api: ['GET /consulta-actividades'],
        nota: 'No figura en la Figura 36; es un módulo real asignado al Operador.',
        hijos: [nodo('Consultar actividades', 'vista', 'Implementado')],
      }),
    ],
    diferencias: [
      'La figura incluye Cuentas por pagar, Compras, Proveedores, Comprobantes y Asistente; el rol OPERADOR no tiene ninguno de esos módulos en rol_modulos (no se modifican permisos).',
      'La figura incluye Caja; el sistema tiene Registro de ingresos y Registro de egresos separados sobre una misma caja.',
      'El sistema asigna Consulta de actividades al Operador; no aparece en la figura.',
      'Cuentas por cobrar se implementa como "Gestión de cobros" (CxC) con cobros, cargos y ajustes reales.',
    ],
    pendientes: [
      'Cuentas por pagar (no existe).',
      'Compras (no existe).',
      'Proveedores (no existe).',
    ],
  },

  /* =================================================================== */
  /* CONTADOR — Figura 37                                                 */
  /* =================================================================== */
  CONTADOR: {
    rol: 'CONTADOR',
    rolDocumento: 'Contador',
    figura: 'Figura 37 — Diagrama navegacional caso contador',
    ubicacion: '5.3.10 (pág. 61 del documento)',
    resumen:
      'Dashboard contador + Cuentas por cobrar/pagar, Ventas, Compras, Cajas y bancos, Clientes, Proveedores, Inventario, Contabilidad (periodos, plan, comprobantes, asientos, libros, reportes, impuestos, consultas) y Asistente.',
    usuarios: 1,
    modulosAsignados: modulosDelRol('CONTADOR'),
    arbol: [
      nodo('Dashboard Contador', 'dashboard', 'Implementado', {
        ruta: '#/',
        api: ['GET /dashboard'],
        nota: 'Vista contable: resultados, balance, comprobantes y periodo abierto.',
        hijos: [
          nodo('Vista principal', 'vista', 'Implementado'),
          nodo('Resumen contable (ingresos, gastos, resultado)', 'vista', 'Implementado'),
          nodo('Comprobantes por estado y periodo abierto', 'vista', 'Implementado'),
          nodo('Últimos movimientos del libro', 'vista', 'Implementado'),
        ],
      }),
      nodo('Cuentas por cobrar', 'modulo', 'Implementado', {
        ruta: '#/gestion-cobros',
        modulo: 'gestion_cobros',
        nota: 'Implementado como Gestión de cobros (CxC).',
        hijos: [
          nodo('Ver cuentas por cobrar', 'vista', 'Implementado', { api: ['GET /cxc'] }),
          nodo('Registrar cuentas por cobrar', 'accion', 'Implementado', { api: ['POST /cxc'] }),
          nodo('Consultar saldos pendientes', 'vista', 'Implementado'),
          nodo('Registrar cobro / ajuste', 'accion', 'Implementado', {
            api: ['POST /cxc/{id}/transacciones'],
          }),
          nodo('Historial de movimientos', 'vista', 'Implementado', { api: ['GET /cxc/{id}'] }),
        ],
      }),
      nodo('Cuentas por pagar', 'modulo', 'Implementado', {
        ruta: '#/cuentas-por-pagar',
        modulo: 'cuentas_por_pagar',
        hijos: [
          nodo('Ver cuentas por pagar', 'vista', 'Implementado', {
            api: ['GET /cuentas-por-pagar'],
          }),
          nodo('Registrar cuentas por pagar', 'accion', 'Implementado', {
            api: ['POST /cuentas-por-pagar'],
          }),
          nodo('Consultar saldos y vencidas', 'vista', 'Implementado'),
          nodo('Registrar pago', 'accion', 'Implementado', {
            api: ['POST /cuentas-por-pagar/{id}/pagos'],
          }),
        ],
      }),
      nodo('Ventas', 'modulo', 'Implementado', {
        ruta: '#/gestion-ventas',
        modulo: 'gestion_ventas',
        hijos: [
          nodo('Ver ventas registradas', 'vista', 'Implementado'),
          nodo('Consultar ventas por periodo', 'vista', 'Implementado'),
        ],
      }),
      nodo('Compras', 'modulo', 'Implementado', {
        ruta: '#/compras',
        modulo: 'compras',
        hijos: [
          nodo('Ver compras registradas', 'vista', 'Implementado', {
            api: ['GET /compras'],
          }),
          nodo('Registrar compra', 'accion', 'Implementado', {
            api: ['POST /compras'],
          }),
          nodo('Consultar detalle de compra', 'vista', 'Implementado'),
        ],
      }),
      nodo('Cajas y bancos', 'modulo', 'Implementado', {
        ruta: '#/cajas-bancos',
        modulo: 'cajas_bancos',
        hijos: [
          nodo('Consultar movimientos de cajas', 'vista', 'Implementado', {
            api: ['GET /cajas-bancos'],
          }),
          nodo('Registrar ingreso y egreso de dinero', 'accion', 'Implementado', {
            api: ['POST /cajas-bancos/{id}/movimientos'],
          }),
          nodo('Ver movimiento bancario', 'vista', 'Implementado'),
        ],
      }),
      nodo('Clientes', 'modulo', 'Implementado', {
        ruta: '#/gestion-clientes',
        modulo: 'gestion_clientes',
        hijos: [
          nodo('Ver clientes registrados', 'vista', 'Implementado', { api: ['GET /clientes'] }),
          nodo('Registrar cliente', 'accion', 'Implementado', { api: ['POST /clientes'] }),
          nodo('Editar información del cliente', 'accion', 'Implementado', {
            api: ['PUT /clientes/{id}'],
          }),
          nodo('Buscar / eliminar cliente', 'accion', 'Implementado', {
            api: ['GET /clientes', 'DELETE /clientes/{id}'],
          }),
        ],
      }),
      nodo('Proveedores', 'modulo', 'Implementado', {
        ruta: '#/proveedores',
        modulo: 'proveedores',
        hijos: [
          nodo('Ver proveedores registrados', 'vista', 'Implementado', {
            api: ['GET /proveedores'],
          }),
          nodo('Registrar un nuevo proveedor', 'accion', 'Implementado', {
            api: ['POST /proveedores'],
          }),
          nodo('Editar información del proveedor', 'accion', 'Implementado', {
            api: ['PUT /proveedores/{id}'],
          }),
        ],
      }),
      nodo('Inventario', 'modulo', 'Implementado', {
        ruta: '#/inventario',
        modulo: 'inventario',
        hijos: [
          nodo('Consultar productos', 'vista', 'Implementado', { api: ['GET /inventario'] }),
          nodo('Consultar existencias', 'vista', 'Implementado'),
          nodo('Ver movimientos de inventario', 'vista', 'Implementado'),
        ],
      }),
      nodo('Contabilidad', 'modulo', 'Implementado', {
        ruta: '#/plan-cuentas',
        modulo: 'contabilidad',
        nota: 'La ruta histórica #/contabilidad redirige a Plan de cuentas; agrupa los submódulos contables reales.',
        hijos: [
          nodo('Periodos contables', 'submodulo', 'Implementado', {
            ruta: '#/periodos-contables',
            modulo: 'periodos_contables',
            hijos: [
              nodo('Listar periodos y cuadratura', 'vista', 'Implementado', {
                api: ['GET /contabilidad/periodos'],
              }),
              nodo('Abrir periodo', 'accion', 'Implementado', {
                api: ['POST /contabilidad/periodos'],
              }),
              nodo('Cerrar periodo', 'accion', 'Implementado', {
                api: ['POST /contabilidad/periodos/{id}/cerrar'],
              }),
            ],
          }),
          nodo('Plan de cuentas', 'submodulo', 'Implementado', {
            ruta: '#/plan-cuentas',
            modulo: 'plan_cuentas',
            hijos: [
              nodo('Listar cuentas con saldos y totales', 'vista', 'Implementado', {
                api: ['GET /contabilidad/plan-cuentas'],
              }),
              nodo('Registrar cuenta', 'accion', 'Implementado', {
                api: ['POST /contabilidad/plan-cuentas'],
              }),
              nodo('Editar cuenta', 'accion', 'Implementado', {
                api: ['PUT /contabilidad/plan-cuentas/{id}'],
              }),
              nodo('Consultar cuenta / dar de baja', 'accion', 'Implementado', {
                api: ['DELETE /contabilidad/plan-cuentas/{id}'],
                nota: 'Baja lógica (INACTIVA); agrupadoras nivel 1 no se dan de baja.',
              }),
            ],
          }),
          nodo('Comprobantes', 'submodulo', 'Implementado', {
            ruta: '#/comprobantes',
            modulo: 'comprobantes',
            hijos: [
              nodo('Listar comprobantes con KPIs', 'vista', 'Implementado', {
                api: ['GET /contabilidad/comprobantes'],
              }),
              nodo('Registrar comprobante', 'accion', 'Implementado', {
                api: ['POST /contabilidad/comprobantes'],
              }),
              nodo('Consultar / buscar comprobante', 'vista', 'Implementado'),
              nodo('Contabilizar comprobante', 'accion', 'Implementado', {
                api: ['POST /contabilidad/comprobantes/{id}/contabilizar'],
              }),
              nodo('Anular comprobante con motivo', 'accion', 'Implementado', {
                api: ['POST /contabilidad/comprobantes/{id}/anular'],
              }),
            ],
          }),
          nodo('Asientos contables', 'submodulo', 'Implementado', {
            modulo: 'comprobantes',
            nota: 'No existe módulo separado: el asiento son las líneas debe/haber del comprobante.',
            hijos: [
              nodo('Registrar asiento (líneas debe/haber)', 'accion', 'Implementado', {
                nota: 'Formulario de comprobante con líneas dinámicas.',
              }),
              nodo('Validar partida doble', 'accion', 'Implementado', {
                nota: 'Validación al contabilizar (fn_validar_asiento).',
              }),
              nodo('Consultar asiento', 'vista', 'Implementado', {
                nota: 'Visible en el libro diario.',
              }),
            ],
          }),
          nodo('Libros contables', 'submodulo', 'Implementado', {
            ruta: '#/libro-contable',
            modulo: 'libro_contable',
            hijos: [
              nodo('Libro diario', 'vista', 'Implementado', { api: ['GET /contabilidad/libro'] }),
              nodo('Libro mayor', 'vista', 'Implementado', { api: ['GET /contabilidad/libro'] }),
              nodo('Consultas', 'vista', 'Implementado'),
            ],
          }),
          nodo('Reportes financieros', 'submodulo', 'Implementado', {
            ruta: '#/reportes-contables',
            modulo: 'reportes_contables',
            hijos: [
              nodo('Balance de comprobación', 'vista', 'Implementado', {
                api: ['GET /contabilidad/reportes'],
              }),
              nodo('Estado de resultados', 'vista', 'Implementado', {
                api: ['GET /contabilidad/reportes'],
              }),
              nodo('Balance general', 'vista', 'Implementado', {
                api: ['GET /contabilidad/reportes'],
              }),
            ],
          }),
          nodo('Descarga de reportes', 'submodulo', 'Implementado', {
            ruta: '#/descarga-reportes',
            modulo: 'descarga_reportes',
            hijos: [
              nodo('Exportar CSV (4 reportes)', 'accion', 'Implementado', {
                api: ['GET /contabilidad/descarga'],
              }),
            ],
          }),
          nodo('Gráficos estadísticos', 'submodulo', 'Implementado', {
            ruta: '#/graficos-estadisticos',
            modulo: 'graficos_estadisticos',
            hijos: [
              nodo('Ingresos vs gastos mensuales', 'vista', 'Implementado', {
                api: ['GET /contabilidad/estadisticas'],
              }),
              nodo('Cuentas con mayor volumen', 'vista', 'Implementado'),
              nodo('Saldos por tipo de cuenta', 'vista', 'Implementado'),
            ],
          }),
          nodo('Impuestos', 'submodulo', 'No implementado', {
            nota: 'La figura/lista la incluye; no existe módulo ni endpoint tributario.',
            hijos: [
              nodo('Gestión y consulta de información tributaria', 'vista', 'No implementado'),
            ],
          }),
          nodo('Consultas contables', 'submodulo', 'No asignado', {
            nota: 'No existe módulo de consultas contables para el Contador; "consulta_comprobantes" está asignado al Auxiliar y es placeholder.',
            hijos: [
              nodo('Consultar comprobantes contables', 'vista', 'No asignado'),
              nodo('Consultas contables del asistente', 'vista', 'No asignado'),
            ],
          }),
        ],
      }),
      nodo('Asistente', 'modulo', 'No asignado', {
        modulo: 'asistente',
        nota: 'La figura lo incluye; en el sistema solo Administrador tiene el módulo (pantalla informativa 2028).',
        hijos: [nodo('Consultas contables', 'vista', 'No asignado')],
      }),
    ],
    diferencias: [
      'La Figura 37 muestra solo hasta Inventario; la lista de la tarea y el sistema incluyen el bloque contable completo (periodos, plan, comprobantes, asientos, libros, reportes, impuestos, consultas).',
      'Cuentas por pagar, Compras, Cajas y bancos, Proveedores, Ventas e Inventario ya están implementados y asignados al Contador.',
      'No existe módulo separado de Asientos: se implementan como líneas del comprobante.',
      'Los reportes financieros reales son `reportes_contables`, `descarga_reportes` (CSV) y `graficos_estadisticos`.',
    ],
    pendientes: [
      'Impuestos (no existe).',
      'Consultas contables (no asignado/sin módulo).',
      'Asistente (no asignado; pantalla informativa 2028).',
    ],
  },

  /* =================================================================== */
  /* AUXILIAR — Figura 38                                                 */
  /* =================================================================== */
  AUXILIAR: {
    rol: 'AUXILIAR',
    rolDocumento: 'Auxiliar',
    figura: 'Figura 38 — Diagrama navegacional caso auxiliar',
    ubicacion: '5.3.11 (pág. 62 del documento)',
    resumen:
      'Dashboard auxiliar + Reportes, Cuentas por cobrar/pagar, Ventas, Compras, Caja, Clientes, Proveedores, Comprobantes, Documentos y Asistente.',
    usuarios: 0,
    modulosAsignados: modulosDelRol('AUXILIAR'),
    arbol: [
      nodo('Dashboard Auxiliar', 'dashboard', 'Implementado', {
        ruta: '#/',
        api: ['GET /dashboard'],
        nota: 'El backend no tiene vista propia para AUXILIAR: recibe la vista de cartera (operador).',
        hijos: [
          nodo('Vista principal', 'vista', 'Implementado'),
          nodo('KPIs de cartera y documentos', 'vista', 'Implementado'),
          nodo('Accesos rápidos filtrados', 'vista', 'Implementado'),
        ],
      }),
      nodo('Reportes', 'modulo', 'No implementado', {
        nota: 'La figura pide reportes de ventas/compras/cobros/pagos; el AUXILIAR no tiene el módulo `reportes` (es de plataforma) ni reportes operativos.',
        hijos: [
          nodo('Consultar reportes de ventas/compras/cobros/pagos', 'vista', 'No implementado'),
        ],
      }),
      nodo('Cuentas por pagar', 'modulo', 'No implementado', {
        nota: 'La figura la incluye; no existe módulo de cuentas por pagar.',
        hijos: [
          nodo('Ver cuentas por pagar', 'vista', 'No implementado'),
          nodo('Registrar cuentas por pagar', 'accion', 'No implementado'),
        ],
      }),
      nodo('Cuentas por cobrar', 'modulo', 'Pendiente', {
        modulo: 'consulta_cobros',
        nota: 'El AUXILIAR tiene `consulta_cobros` (placeholder) y `gestion_clientes`; no tiene `gestion_cobros`, por lo que no puede registrar cobros.',
        hijos: [
          nodo('Ver cuentas por cobrar', 'vista', 'Pendiente', { nota: 'Módulo consulta_cobros.' }),
          nodo('Registrar cuentas por cobrar', 'accion', 'No asignado', {
            nota: 'Requiere `gestion_cobros`, no asignado al AUXILIAR.',
          }),
          nodo('Consultar saldos pendientes', 'vista', 'Pendiente'),
        ],
      }),
      nodo('Ventas', 'modulo', 'Pendiente', {
        modulo: 'consulta_ventas',
        hijos: [
          nodo('Ver ventas registradas', 'vista', 'Pendiente'),
          nodo('Registrar ventas', 'accion', 'No asignado', {
            nota: 'Requiere `gestion_ventas`, no asignado al AUXILIAR.',
          }),
          nodo('Consultar ventas por periodo', 'vista', 'Pendiente'),
        ],
      }),
      nodo('Compras', 'modulo', 'No implementado', {
        nota: 'La figura la incluye; no existe módulo de compras.',
        hijos: [
          nodo('Ver compras registradas', 'vista', 'No implementado'),
          nodo('Registrar compra', 'accion', 'No implementado'),
          nodo('Consultar detalle de compra', 'vista', 'No implementado'),
        ],
      }),
      nodo('Caja', 'modulo', 'No implementado', {
        nota: 'La figura la incluye; no hay módulo de caja ni movimientos para el AUXILIAR.',
        hijos: [
          nodo('Consultar saldo de caja', 'vista', 'No implementado'),
          nodo('Registrar ingreso y egreso', 'accion', 'No implementado'),
          nodo('Consultar movimientos de caja', 'vista', 'No implementado'),
        ],
      }),
      nodo('Clientes', 'modulo', 'Implementado', {
        ruta: '#/gestion-clientes',
        modulo: 'gestion_clientes',
        hijos: [
          nodo('Ver clientes registrados', 'vista', 'Implementado', { api: ['GET /clientes'] }),
          nodo('Registrar cliente', 'accion', 'Implementado', { api: ['POST /clientes'] }),
          nodo('Editar información del cliente', 'accion', 'Implementado', {
            api: ['PUT /clientes/{id}'],
          }),
          nodo('Buscar / eliminar cliente', 'accion', 'Implementado', {
            api: ['GET /clientes', 'DELETE /clientes/{id}'],
          }),
        ],
      }),
      nodo('Proveedores', 'modulo', 'No implementado', {
        nota: 'La figura la incluye; no existe módulo de proveedores.',
        hijos: [
          nodo('Ver proveedores registrados', 'vista', 'No implementado'),
          nodo('Registrar un nuevo proveedor', 'accion', 'No implementado'),
          nodo('Editar información del proveedor', 'accion', 'No implementado'),
        ],
      }),
      nodo('Comprobantes', 'modulo', 'Pendiente', {
        modulo: 'consulta_comprobantes',
        nota: 'El AUXILIAR tiene solo consulta (placeholder); registrar requiere el módulo `comprobantes`, no asignado.',
        hijos: [
          nodo('Consultar comprobantes', 'vista', 'Pendiente'),
          nodo('Registrar comprobantes', 'accion', 'No asignado'),
          nodo('Buscar comprobante por fecha', 'vista', 'Pendiente'),
        ],
      }),
      nodo('Documentos', 'modulo', 'No implementado', {
        nota: 'La figura pide registrar/buscar/consultar documentos y adjuntar archivos; no existe módulo ni tabla de documentos.',
        hijos: [
          nodo('Registrar y buscar documentos', 'accion', 'No implementado'),
          nodo('Consultar documentos registrados', 'vista', 'No implementado'),
          nodo('Organizar y adjuntar archivos', 'accion', 'No implementado'),
        ],
      }),
      nodo('Asistente', 'modulo', 'No asignado', {
        modulo: 'asistente',
        nota: 'La figura lo incluye; en el sistema solo Administrador lo tiene (pantalla informativa 2028).',
        hijos: [nodo('Consultas contables', 'vista', 'No asignado')],
      }),
      nodo('Consulta de información', 'modulo', 'Pendiente', {
        ruta: '#/consulta-informacion',
        modulo: 'consulta_informacion',
        nota: 'No figura en la Figura 38; es un módulo real asignado al Auxiliar.',
        hijos: [nodo('Consultar información del sistema', 'vista', 'Pendiente')],
      }),
      nodo('Registro de operaciones autorizadas', 'modulo', 'Pendiente', {
        ruta: '#/registro-operaciones-autorizadas',
        modulo: 'registro_operaciones_autorizadas',
        nota: 'No figura en la Figura 38; es un módulo real asignado al Auxiliar.',
        hijos: [nodo('Registrar operaciones autorizadas', 'accion', 'Pendiente')],
      }),
    ],
    diferencias: [
      'El rol real se llama AUXILIAR (nombre visible "Gerente") y hoy no tiene usuarios asignados.',
      'La figura otorga al auxiliar casi toda la navegación operativa (ventas, compras, caja, proveedores, etc.); rol_modulos solo le da gestión de clientes y consultas, por lo que esas ramas se marcan como no asignadas/no implementadas.',
      'El backend no tiene dashboard propio para AUXILIAR: usa la vista de operador (cartera).',
      'El sistema le asigna Consulta de información y Registro de operaciones autorizadas; no aparecen en la figura.',
    ],
    pendientes: [
      'Reportes operativos (no existe para el rol).',
      'Cuentas por pagar (no existe).',
      'Compras (no existe).',
      'Caja (no existe).',
      'Proveedores (no existe).',
      'Documentos y adjuntos (no existe).',
      'Registrar cuentas por cobrar/ventas/comprobantes (no asignado).',
      'Consultas (placeholders).',
    ],
  },

  /* =================================================================== */
  /* SUPERVISOR — rol real sin figura en el documento                     */
  /* =================================================================== */
  SUPERVISOR: {
    rol: 'SUPERVISOR',
    rolDocumento: 'No figura en el documento (rol real del sistema)',
    figura: 'Sin figura — se documenta por los permisos reales',
    ubicacion: 'test.rol_modulos (rol_id=5)',
    resumen:
      'Dashboard + Usuarios activos, Reportes, Log, Estadísticas, Creación de roles, Suscripción (propia), Configuración de cuenta y consultas operativas.',
    usuarios: 3,
    modulosAsignados: modulosDelRol('SUPERVISOR'),
    arbol: [
      nodo('Dashboard Supervisor', 'dashboard', 'Implementado', {
        ruta: '#/',
        api: ['GET /dashboard'],
        nota: 'Sin vista propia: recibe la vista de cartera (operador).',
        hijos: [
          nodo('Vista principal', 'vista', 'Implementado'),
          nodo('KPIs de cartera', 'vista', 'Implementado'),
          nodo('Accesos rápidos', 'vista', 'Implementado'),
        ],
      }),
      nodo('Usuarios activos', 'modulo', 'Implementado', {
        ruta: '#/usuarios-activos',
        modulo: 'usuarios_activos',
        nota: 'CRUD completo dentro del ámbito de empresas (A07).',
        hijos: [
          nodo('Listar usuarios', 'vista', 'Implementado', { api: ['GET /usuarios-activos'] }),
          nodo('Crear / editar usuario', 'accion', 'Implementado', {
            api: ['POST /usuarios-activos', 'PUT /usuarios-activos/{usuarioId}'],
          }),
          nodo('Baja / reactivación', 'accion', 'Implementado', {
            api: ['POST /usuarios-activos/{usuarioId}/estado'],
          }),
          nodo('Descargar PDF', 'accion', 'Implementado', { api: ['GET /usuarios-activos/pdf'] }),
        ],
      }),
      nodo('Reportes de plataforma', 'modulo', 'Implementado', {
        ruta: '#/reportes',
        modulo: 'reportes',
        hijos: [
          nodo('Ver reporte', 'vista', 'Implementado', { api: ['GET /reportes'] }),
          nodo('Descargar PDF', 'accion', 'Implementado', { api: ['GET /reportes/pdf'] }),
        ],
      }),
      nodo('Log', 'modulo', 'Implementado', {
        ruta: '#/log',
        modulo: 'log',
        hijos: [
          nodo('Consultar eventos con filtros', 'vista', 'Implementado', { api: ['GET /log'] }),
          nodo('Descargar PDF', 'accion', 'Implementado', { api: ['GET /log/pdf'] }),
        ],
      }),
      nodo('Estadísticas', 'modulo', 'Pendiente', {
        ruta: '#/estadisticas',
        modulo: 'estadisticas',
        hijos: [nodo('Indicadores y gráficos', 'vista', 'Pendiente')],
      }),
      nodo('Creación de roles', 'modulo', 'Implementado', {
        ruta: '#/creacion-roles',
        modulo: 'creacion_roles',
        hijos: [
          nodo('Listar / crear / editar / eliminar roles', 'accion', 'Implementado', {
            api: ['GET /roles', 'POST /roles', 'PUT /roles/{id}', 'DELETE /roles/{id}'],
          }),
          nodo('Matriz de módulos', 'vista', 'Implementado'),
        ],
      }),
      nodo('Suscripción', 'modulo', 'Implementado', {
        ruta: '#/suscripcion',
        modulo: 'suscripcion',
        nota: 'Vista de la propia suscripción; aprobar/rechazar es exclusivo del Administrador.',
        hijos: [
          nodo('Ver plan, estado y vigencia', 'vista', 'Implementado', {
            api: ['GET /suscripciones'],
          }),
          nodo('Historial de pagos', 'vista', 'Implementado'),
          nodo('Descargar comprobante', 'accion', 'Implementado', {
            api: ['GET /suscripciones/pagos/{pagoId}/comprobante'],
          }),
        ],
      }),
      nodo('Configuración', 'modulo', 'Implementado', {
        ruta: '#/configuracion',
        modulo: 'configuracion',
        nota: 'La ruta abre la configuración real de la cuenta (no una configuración general futura).',
        hijos: [
          nodo('Editar ficha (nombre/correo)', 'accion', 'Implementado', { api: ['POST /auth/perfil'] }),
          nodo('Empresa principal', 'accion', 'Implementado', {
            api: ['POST /auth/empresa-principal'],
          }),
          nodo('Cambiar contraseña', 'accion', 'Implementado', {
            api: ['POST /auth/cambiar-contrasena'],
          }),
          nodo('Activar 2FA', 'accion', 'Implementado', {
            api: ['POST /auth/2fa/preparar', 'POST /auth/2fa/activar'],
          }),
        ],
      }),
      nodo('Consulta de actividades', 'modulo', 'Pendiente', {
        ruta: '#/consulta-actividades',
        modulo: 'consulta_actividades',
        hijos: [nodo('Consultar actividades', 'vista', 'Pendiente')],
      }),
      nodo('Consulta de ventas', 'modulo', 'Pendiente', {
        ruta: '#/consulta-ventas',
        modulo: 'consulta_ventas',
        hijos: [nodo('Consultar ventas', 'vista', 'Pendiente')],
      }),
      nodo('Consulta de cobros', 'modulo', 'Pendiente', {
        ruta: '#/consulta-cobros',
        modulo: 'consulta_cobros',
        hijos: [nodo('Consultar cobros', 'vista', 'Pendiente')],
      }),
    ],
    diferencias: [
      'El rol SUPERVISOR existe en test.roles (id 5, 3 usuarios) pero no tiene figura en el documento.',
      'No tiene dashboard propio: el backend le entrega la vista de cartera del operador.',
      'Puede administrar usuarios y roles de su empresa, pero no aprobar pagos ni crear/descargar respaldos.',
      'Su suscripción es de solo lectura, salvo la descarga de comprobantes.',
    ],
    pendientes: [
      'Estadísticas (placeholder).',
      'Consultas de actividades/ventas/cobros (placeholders).',
    ],
  },
}

/** Cuenta los nodos del árbol por estado (verificación rápida). */
export function resumenNodosPorEstado(codigo: RolCodigo): Record<EstadoNodo, number> {
  const conteo: Record<EstadoNodo, number> = {
    Implementado: 0,
    Pendiente: 0,
    'No implementado': 0,
    'No asignado': 0,
    Informativo: 0,
  }
  const visitar = (nodos: NodoNav[]): void => {
    for (const n of nodos) {
      conteo[n.estado] += 1
      if (n.hijos) visitar(n.hijos)
    }
  }
  visitar(arbolesNavegacionPorRol[codigo].arbol)
  return conteo
}
