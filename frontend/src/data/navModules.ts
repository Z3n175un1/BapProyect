import type { ModuleLink, ModuleSlug } from '../types/dashboard'

/**
 * Catálogo de METADATOS de presentación (etiquetas, iconos, descripciones).
 *
 * NOTA FASE D/E: este catálogo NO decide permisos. Los módulos visibles
 * provienen EXCLUSIVAMENTE de AuthContext (modulos[] del backend, calculados
 * con la regla A06: veto individual > habilitación individual > rol).
 * El backend revalida el acceso en cada solicitud; ocultar aquí no protege.
 */
export const navModules: ModuleLink[] = [
  {
    slug: 'dashboard',
    label: 'Inicio',
    description: 'Vista general con indicadores, gráficos y accesos rápidos del sistema.',
    icon: 'home',
    section: 'General',
    status: 'Activo',
    features: [],
  },
  {
    slug: 'asistente',
    label: 'Asistente',
    description: 'Asistente inteligente para consultas contables (versión programada para 2028).',
    icon: 'bot',
    section: 'General',
    status: 'Activo',
    features: [{ label: 'Cartel informativo COMING SOON 2028', status: 'Activo' }],
  },
  {
    slug: 'usuarios-activos',
    label: 'Usuarios activos',
    description: 'Usuarios registrados, estado de cuenta e indicadores de actividad.',
    icon: 'users',
    section: 'General',
    status: 'Activo',
    features: [
      { label: 'Visualizar usuarios registrados', status: 'Activo' },
      { label: 'Consultar usuarios activos e inactivos', status: 'Activo' },
      { label: 'Mostrar información general de los usuarios', status: 'Activo' },
      { label: 'Visualizar indicadores de actividad', status: 'Activo' },
      { label: 'Crear y editar usuarios con rol y empresa', status: 'Activo' },
      { label: 'Baja y reactivación de cuentas (cierra sesiones)', status: 'Activo' },
      { label: 'Descargar el listado en PDF', status: 'Activo' },
    ],
  },
  {
    slug: 'ganancias-del-dia',
    label: 'Ganancias del mes',
    description: 'Resumen de ingresos, ticket promedio y evolución mensual de la plataforma.',
    icon: 'wallet',
    section: 'General',
    status: 'Activo',
    features: [
      { label: 'Ingresos del mes, ticket promedio y total histórico', status: 'Activo' },
      { label: 'Pagos aprobados, pendientes y rechazados', status: 'Activo' },
      { label: 'Serie de ingresos de los últimos 6 meses', status: 'Activo' },
      { label: 'Movimientos del mes con estado de pago', status: 'Activo' },
      { label: 'Precios de referencia (mensual Bs 3.500 / anual Bs 31.500)', status: 'Activo' },
    ],
  },
  {
    slug: 'modulos-habilitados',
    label: 'Módulos habilitados',
    description: 'Habilitación y deshabilitación de módulos por usuario, con bitácora de cambios.',
    icon: 'lock',
    section: 'Sistema',
    status: 'Activo',
    features: [
      { label: 'Visualizar los módulos disponibles para cada usuario', status: 'Activo' },
      { label: 'Habilitar y deshabilitar módulos por cuenta', status: 'Activo' },
      { label: 'Consultar el historial de cambios (bitácora)', status: 'Activo' },
    ],
  },
  {
    slug: 'respaldos',
    label: 'Respaldos',
    description: 'Historial con fechas, tamaños y estados de los respaldos del sistema.',
    icon: 'database',
    section: 'Sistema',
    status: 'Activo',
    features: [
      { label: 'Historial con fechas y estados de respaldos', status: 'Activo' },
      { label: 'Tamaños y estado por respaldo (exitoso/fallido/en progreso)', status: 'Activo' },
      { label: 'KPIs: último respaldo y resumen por estado', status: 'Activo' },
      { label: 'Búsqueda por nombre o descripción', status: 'Activo' },
      { label: 'Crear respaldo y descargar .dump (solo administrador)', status: 'Activo' },
      { label: 'Descargar el reporte de respaldos en PDF', status: 'Activo' },
    ],
  },
  {
    slug: 'estadisticas',
    label: 'Estadísticas',
    description: 'Indicadores y gráficos de utilización del sistema.',
    icon: 'bar-chart',
    section: 'Sistema',
    status: 'Activo',
    features: [
      { label: 'Usuarios, empresas y suscripciones', status: 'Activo' },
      { label: 'Actividad de seguridad de los últimos 14 días', status: 'Activo' },
      { label: 'Eventos por tipo y severidad', status: 'Activo' },
      { label: 'Módulos asignados y usuarios por rol', status: 'Activo' },
      { label: 'Cartera y estado de comprobantes', status: 'Activo' },
    ],
  },
  {
    slug: 'reportes',
    label: 'Reportes',
    description: 'Reportes de la plataforma: empresas, suscripciones e ingresos.',
    icon: 'file-text',
    section: 'Sistema',
    status: 'Activo',
    features: [
      { label: 'Resumen de empresas y suscripciones', status: 'Activo' },
      { label: 'Ingresos mensuales y por plan', status: 'Activo' },
      { label: 'Últimos pagos registrados', status: 'Activo' },
      { label: 'Descargar el reporte en PDF', status: 'Activo' },
    ],
  },
  {
    slug: 'reporte-global',
    label: 'Reporte global',
    description: 'Reporte operativo unificado: cuentas por pagar, cuentas por cobrar, ventas, compras, cajas y contabilidad.',
    icon: 'file-text',
    section: 'Sistema',
    status: 'Activo',
    features: [
      { label: 'Filtros por sección y rango de fechas', status: 'Activo' },
      { label: 'Cuentas por pagar y por cobrar', status: 'Activo' },
      { label: 'Ventas, compras y cajas/bancos', status: 'Activo' },
      { label: 'Estados contables y descarga PDF', status: 'Activo' },
    ],
  },
  {
    slug: 'creacion-roles',
    label: 'Creación de roles',
    description: 'Creación y administración de roles y sus permisos.',
    icon: 'user-plus',
    section: 'Sistema',
    status: 'Activo',
    features: [
      { label: 'Crear, editar y eliminar roles', status: 'Activo' },
      { label: 'Matriz de módulos y permisos', status: 'Activo' },
    ],
  },
  {
    slug: 'log',
    label: 'Log',
    description: 'Bitácora de eventos de seguridad del sistema.',
    icon: 'clipboard',
    section: 'Sistema',
    status: 'Activo',
    features: [
      { label: 'Consultar eventos con filtros', status: 'Activo' },
      { label: 'Paginación de la bitácora', status: 'Activo' },
      { label: 'Descargar la bitácora filtrada en PDF', status: 'Activo' },
    ],
  },
  {
    slug: 'libro-contable',
    label: 'Libro contable',
    description: 'Libro diario y libro mayor con los movimientos contabilizados.',
    icon: 'book',
    section: 'Contabilidad',
    status: 'Activo',
    features: [
      {
        label: 'Libro diario de comprobantes contabilizados',
        status: 'Activo',
      },
      { label: 'Libro mayor con saldos por cuenta', status: 'Activo' },
    ],
  },
  {
    slug: 'plan-cuentas',
    label: 'Plan de cuentas',
    description: 'Plan de cuentas contables de la empresa con saldos del libro.',
    icon: 'bar-chart',
    section: 'Contabilidad',
    status: 'Activo',
    features: [
      { label: 'Consultar el plan de cuentas', status: 'Activo' },
      { label: 'Adicionar, editar y dar de baja cuentas', status: 'Activo' },
    ],
  },
  {
    slug: 'periodos-contables',
    label: 'Periodos contables',
    description: 'Apertura y cierre de periodos contables con cuadratura.',
    icon: 'calendar',
    section: 'Contabilidad',
    status: 'Activo',
    features: [
      { label: 'Consultar periodos contables', status: 'Activo' },
      { label: 'Abrir y cerrar periodos', status: 'Activo' },
    ],
  },
  {
    slug: 'comprobantes',
    label: 'Comprobantes',
    description: 'Registro, contabilización y anulación de comprobantes contables.',
    icon: 'receipt',
    section: 'Contabilidad',
    status: 'Activo',
    features: [
      { label: 'Registrar comprobantes con asientos', status: 'Activo' },
      { label: 'Contabilizar comprobantes en borrador', status: 'Activo' },
      { label: 'Anular comprobantes con motivo', status: 'Activo' },
    ],
  },
  {
    slug: 'reportes-contables',
    label: 'Reportes contables',
    description: 'Reportes contables y estados financieros.',
    icon: 'file-text',
    section: 'Contabilidad',
    status: 'Activo',
    features: [
      { label: 'Balance de comprobación por cuenta', status: 'Activo' },
      { label: 'Estado de resultados con detalle por cuenta', status: 'Activo' },
      { label: 'Balance general (activo, pasivo y patrimonio)', status: 'Activo' },
    ],
  },
  {
    slug: 'descarga-reportes',
    label: 'Descarga de reportes',
    description: 'Descarga de reportes generados en distintos formatos.',
    icon: 'download',
    section: 'Contabilidad',
    status: 'Activo',
    features: [
      {
        label: 'Exportar CSV: balance de comprobación, estado de resultados, balance general y resumen',
        status: 'Activo',
      },
    ],
  },
  {
    slug: 'graficos-estadisticos',
    label: 'Gráficos estadísticos',
    description: 'Gráficos estadísticos de la información contable.',
    icon: 'chart-pie',
    section: 'Contabilidad',
    status: 'Activo',
    features: [
      { label: 'Ingresos vs gastos mensuales', status: 'Activo' },
      { label: 'Cuentas con mayor volumen de movimientos', status: 'Activo' },
      { label: 'Saldos por tipo de cuenta', status: 'Activo' },
    ],
  },
  {
    slug: 'registro-ingresos',
    label: 'Registro de ingresos',
    description: 'Registro de ingresos operativos del día.',
    icon: 'trending-up',
    section: 'Operaciones',
    status: 'Activo',
    features: [
      { label: 'Registrar ingresos de caja con moneda y referencia', status: 'Activo' },
      { label: 'Historial de ingresos con filtros por fecha y concepto', status: 'Activo' },
      { label: 'Saldo de caja calculado desde los movimientos', status: 'Activo' },
    ],
  },
  {
    slug: 'registro-egresos',
    label: 'Registro de egresos',
    description: 'Registro de egresos operativos del día.',
    icon: 'trending-down',
    section: 'Operaciones',
    status: 'Activo',
    features: [
      { label: 'Registrar egresos de caja con moneda y referencia', status: 'Activo' },
      { label: 'Historial de egresos con filtros por fecha y concepto', status: 'Activo' },
      { label: 'Saldo de caja calculado desde los movimientos', status: 'Activo' },
    ],
  },
  {
    slug: 'gestion-clientes',
    label: 'Gestión de clientes',
    description: 'Gestión de clientes, documentos y datos de contacto.',
    icon: 'users',
    section: 'Operaciones',
    status: 'Activo',
    features: [
      { label: 'Registro de clientes (razón social, documento y contacto)', status: 'Activo' },
      { label: 'Búsqueda por razón social, documento o correo', status: 'Activo' },
      { label: 'Edición y eliminación con confirmación', status: 'Activo' },
      { label: 'Unicidad tipo + número de documento validada en el backend', status: 'Activo' },
    ],
  },
  {
    slug: 'inventario',
    label: 'Inventario',
    description: 'Productos, existencias y movimientos de inventario de la empresa.',
    icon: 'package',
    section: 'Operaciones',
    status: 'Activo',
    features: [
      { label: 'Registro de productos con código, unidad y precios', status: 'Activo' },
      { label: 'Stock calculado desde entradas, salidas y ajustes', status: 'Activo' },
      { label: 'Movimientos con control de stock insuficiente', status: 'Activo' },
      { label: 'Alertas de productos bajo el stock mínimo', status: 'Activo' },
    ],
  },
  {
    slug: 'gestion-ventas',
    label: 'Gestión de ventas',
    description: 'Facturas, notas de débito y documentos de venta.',
    icon: 'receipt',
    section: 'Operaciones',
    status: 'Activo',
    features: [
      { label: 'Registro de facturas y notas de débito', status: 'Activo' },
      { label: 'Edición y baja de documentos sin movimientos', status: 'Activo' },
      { label: 'Consulta por período con saldo y estado', status: 'Activo' },
      { label: 'Indicadores de cartera y documentos saldados', status: 'Activo' },
    ],
  },
  {
    slug: 'gestion-cobros',
    label: 'Gestión de cobros',
    description: 'Cartera de cuentas por cobrar: documentos de venta, cobros y ajustes.',
    icon: 'wallet',
    section: 'Operaciones',
    status: 'Activo',
    features: [
      { label: 'Registro de documentos de venta (FA/ND) con cliente y moneda', status: 'Activo' },
      { label: 'Cobros parciales o totales con control de saldo', status: 'Activo' },
      { label: 'Cargos adicionales y ajustes en BOB/USD (+/−)', status: 'Activo' },
      { label: 'Historial de movimientos por documento', status: 'Activo' },
      { label: 'KPIs de cartera por moneda y antigüedad de documentos', status: 'Activo' },
    ],
  },
  {
    slug: 'consulta-actividades',
    label: 'Consulta de actividades',
    description: 'Consulta de actividades operativas registradas.',
    icon: 'clock',
    section: 'Operaciones',
    status: 'Activo',
    features: [
      { label: 'Eventos de seguridad con usuario, fecha e IP', status: 'Activo' },
      { label: 'Filtros por tipo, severidad, fechas y búsqueda', status: 'Activo' },
      { label: 'Paginación y resumen por severidad', status: 'Activo' },
    ],
  },
  {
    slug: 'consulta-informacion',
    label: 'Consulta de información',
    description: 'Consulta general de información del sistema.',
    icon: 'search',
    section: 'Consultas',
    status: 'Activo',
    features: [
      { label: 'Búsqueda de clientes por razón social, documento o correo', status: 'Activo' },
      { label: 'Documentos de venta con saldo por cliente', status: 'Activo' },
      { label: 'Resumen de saldos en BOB y USD', status: 'Activo' },
    ],
  },
  {
    slug: 'registro-operaciones-autorizadas',
    label: 'Registro de operaciones autorizadas',
    description: 'Registro de operaciones previamente autorizadas.',
    icon: 'shield',
    section: 'Consultas',
    status: 'Activo',
    features: [
      { label: 'Alta de operación con referencia, monto y responsable', status: 'Activo' },
      { label: 'Historial con filtros por fecha y búsqueda', status: 'Activo' },
      { label: 'Totales por moneda', status: 'Activo' },
    ],
  },
  {
    slug: 'suscripcion',
    label: 'Suscripción',
    description: 'Plan, pagos y vigencia de la suscripción del sistema.',
    icon: 'wallet',
    section: 'Sistema',
    status: 'Activo',
    features: [
      { label: 'Consultar plan y estado de la suscripción', status: 'Activo' },
      { label: 'Historial de pagos con comprobantes', status: 'Activo' },
      { label: 'Aprobación de pagos (SUPER ADMIN)', status: 'Activo' },
      {
        label: 'Vista propia para el Supervisor (plan, vigencia e historial)',
        status: 'Activo',
      },
    ],
  },
  {
    slug: 'configuracion',
    label: 'Configuración',
    description: 'Datos de la cuenta, empresa principal, contraseña y segundo factor (2FA).',
    icon: 'settings',
    section: 'Sistema',
    status: 'Activo',
    features: [
      { label: 'Editar nombre y correo de la cuenta', status: 'Activo' },
      { label: 'Seleccionar la empresa principal', status: 'Activo' },
      { label: 'Cambiar la contraseña', status: 'Activo' },
      { label: 'Activar el segundo factor (2FA/TOTP)', status: 'Activo' },
    ],
  },
  {
    slug: 'consulta-ventas',
    label: 'Consulta de ventas',
    description: 'Consulta de ventas y documentos emitidos.',
    icon: 'cart',
    section: 'Consultas',
    status: 'Activo',
    features: [
      { label: 'Documentos de venta por período y cliente', status: 'Activo' },
      { label: 'Saldo, estado y vencimiento por documento', status: 'Activo' },
      { label: 'Filtros por estado de cobro', status: 'Activo' },
    ],
  },
  {
    slug: 'consulta-cobros',
    label: 'Consulta de cobros',
    description: 'Consulta de cobros y pagos registrados.',
    icon: 'wallet',
    section: 'Consultas',
    status: 'Activo',
    features: [
      { label: 'Cobros por período, cliente o documento', status: 'Activo' },
      { label: 'Totales cobrados en BOB y USD', status: 'Activo' },
      { label: 'Número de documento de pago', status: 'Activo' },
    ],
  },
  {
    slug: 'consulta-comprobantes',
    label: 'Consulta de comprobantes',
    description: 'Consulta de comprobantes contables.',
    icon: 'receipt',
    section: 'Consultas',
    status: 'Activo',
    features: [
      { label: 'Comprobantes por período y estado', status: 'Activo' },
      { label: 'Detalle de líneas debe/haber por cuenta', status: 'Activo' },
      { label: 'Totales de partida doble', status: 'Activo' },
    ],
  },
  {
    slug: 'proveedores',
    label: 'Proveedores',
    description: 'Catálogo de proveedores con datos de contacto y estado.',
    icon: 'briefcase',
    section: 'Operaciones',
    status: 'Activo',
    features: [
      { label: 'Registro de proveedores con NIT y contacto', status: 'Activo' },
      { label: 'Dirección y datos de contacto', status: 'Activo' },
      { label: 'Activación y desactivación de proveedores', status: 'Activo' },
    ],
  },
  {
    slug: 'compras',
    label: 'Compras',
    description: 'Registro de compras y servicios a proveedores.',
    icon: 'cart',
    section: 'Operaciones',
    status: 'Activo',
    features: [
      { label: 'Compras en BOB y USD', status: 'Activo' },
      { label: 'Número de documento y tipo', status: 'Activo' },
      { label: 'Estado pendiente o pagada', status: 'Activo' },
    ],
  },
  {
    slug: 'cuentas-por-pagar',
    label: 'Cuentas por pagar',
    description: 'Control de obligaciones con proveedores y pagos.',
    icon: 'receipt',
    section: 'Operaciones',
    status: 'Activo',
    features: [
      { label: 'Cuentas con vencimiento y proveedor', status: 'Activo' },
      { label: 'Registro de pagos parciales o totales', status: 'Activo' },
      { label: 'Saldo y detección de vencidas', status: 'Activo' },
    ],
  },
  {
    slug: 'cajas-bancos',
    label: 'Cajas y bancos',
    description: 'Cajas y cuentas bancarias con sus movimientos.',
    icon: 'archive',
    section: 'Operaciones',
    status: 'Activo',
    features: [
      { label: 'Cajas y bancos en BOB y USD', status: 'Activo' },
      { label: 'Movimientos de ingreso y egreso', status: 'Activo' },
      { label: 'Saldo actual calculado desde movimientos', status: 'Activo' },
    ],
  },
  {
    slug: 'empresa',
    label: 'Empresa',
    description: 'Información empresarial autorizada de la empresa.',
    icon: 'briefcase',
    section: 'Sistema',
    status: 'Activo',
    features: [
      { label: 'Consultar razón social y NIT', status: 'Activo' },
      { label: 'Datos de contacto y dirección', status: 'Activo' },
      { label: 'Actualizar información autorizada', status: 'Activo' },
    ],
  },
]

export function findModule(slug: string): ModuleLink | undefined {
  return navModules.find((m) => m.slug === slug)
}

export function isModuleRoute(route: string): route is ModuleSlug {
  return navModules.some((m) => m.slug === route)
}

/** Módulos visibles: Inicio (siempre) + los EFFECTIVOS emitidos por el backend. */
export function modulesFor(modulosAutorizados: string[]): ModuleLink[] {
  const autorizados = new Set(modulosAutorizados)
  return navModules.filter(
    (m) => m.slug === 'dashboard' || autorizados.has(m.slug),
  )
}

/** Agrupa los módulos visibles por sección, respetando el orden del catálogo. */
export function moduleSectionsFor(
  modulosAutorizados: string[],
): Array<{ section: string; modules: ModuleLink[] }> {
  const sections: Array<{ section: string; modules: ModuleLink[] }> = []
  for (const module of modulesFor(modulosAutorizados)) {
    const group = sections.find((s) => s.section === module.section)
    if (group) group.modules.push(module)
    else sections.push({ section: module.section, modules: [module] })
  }
  return sections
}

/* Accesos rápidos: permitir sólo slugs efectivos (incluye dashboard). */
export function quickAccessAllowed(slug: ModuleSlug, modulosAutorizados: string[]): boolean {
  if (slug === 'dashboard') return true
  return modulosAutorizados.includes(slug)
}
