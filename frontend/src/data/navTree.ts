import type { IconName } from '../components/ui/Icon'
import type { ModuleSlug, UserRole } from '../types/dashboard'
import { navModules } from './navModules'

/** Nodo del árbol de navegación lateral (grupo -> subapartado -> módulo). */
export interface NavigationNode {
  key: string
  label: string
  icon: IconName
  slug?: ModuleSlug
  children?: NavigationNode[]
  /** Subapartado aún no implementado; se muestra deshabilitado como "Pronto". */
  placeholder?: boolean
}

const meta = (slug: ModuleSlug) => {
  const encontrado = navModules.find((m) => m.slug === slug)
  if (!encontrado) throw new Error(`Módulo no encontrado en el catálogo: ${slug}`)
  return encontrado
}

const leaf = (slug: ModuleSlug): NavigationNode => ({
  key: slug,
  label: meta(slug).label,
  icon: meta(slug).icon,
  slug,
})

/**
 * Módulos ya reubicados dentro de los grupos principales (Contabilidad General,
 * Cuentas por pagar y Cuentas por cobrar). El resto conserva su sección original.
 */
const SLUGS_REUBICADOS = new Set<ModuleSlug>([
  'comprobantes',
  'libro-contable',
  'consulta-comprobantes',
  'plan-cuentas',
  'graficos-estadisticos',
  'periodos-contables',
  'configuracion',
  'reportes-contables',
  'descarga-reportes',
  'reporte-global',
  'compras',
  'cuentas-por-pagar',
  'cajas-bancos',
  'proveedores',
  'gestion-ventas',
  'gestion-cobros',
  'gestion-clientes',
])

const grupoContabilidadGeneral: NavigationNode = {
  key: 'grupo-contabilidad-general',
  label: 'Contabilidad General',
  icon: 'book',
  children: [
    {
      key: 'cg-comprobantes',
      label: 'Comprobantes',
      icon: 'receipt',
      children: [leaf('comprobantes'), leaf('libro-contable'), leaf('consulta-comprobantes')],
    },
    { key: 'cg-plan-cuentas', label: 'Plan de cuentas', icon: 'bar-chart', children: [leaf('plan-cuentas')] },
    { key: 'cg-nomenclaturas', label: 'Nomenclaturas', icon: 'book', placeholder: true },
    { key: 'cg-presupuesto', label: 'Presupuesto', icon: 'chart-pie', placeholder: true },
    {
      key: 'cg-indices',
      label: 'Índices financieros',
      icon: 'trending-up',
      children: [leaf('graficos-estadisticos')],
    },
    { key: 'cg-cierres', label: 'Cierres y aperturas', icon: 'calendar', children: [leaf('periodos-contables')] },
    { key: 'cg-configuracion', label: 'Configuraciones', icon: 'settings', children: [leaf('configuracion')] },
    {
      key: 'cg-reportes',
      label: 'Reportes',
      icon: 'file-text',
      children: [leaf('reportes-contables'), leaf('descarga-reportes')],
    },
  ],
}

const grupoCuentasPorPagar: NavigationNode = {
  key: 'grupo-cuentas-por-pagar',
  label: 'Cuentas por pagar',
  icon: 'receipt',
  children: [
    {
      key: 'cxp-transacciones',
      label: 'Transacciones',
      icon: 'wallet',
      children: [leaf('compras'), leaf('cuentas-por-pagar'), leaf('cajas-bancos')],
    },
    { key: 'cxp-proveedores', label: 'Proveedores', icon: 'briefcase', children: [leaf('proveedores')] },
  ],
}

const grupoReporteGlobal: NavigationNode = {
  key: 'grupo-reporte-global',
  label: 'Reporte global',
  icon: 'file-text',
  children: [leaf('reporte-global')],
}

const grupoCuentasPorCobrar: NavigationNode = {
  key: 'grupo-cuentas-por-cobrar',
  label: 'Cuentas por cobrar',
  icon: 'wallet',
  children: [
    {
      key: 'cxc-transacciones',
      label: 'Transacciones',
      icon: 'cart',
      children: [leaf('gestion-ventas'), leaf('gestion-cobros')],
    },
    { key: 'cxc-nomenclaturas', label: 'Nomenclaturas', icon: 'book', children: [leaf('gestion-clientes')] },
  ],
}

const ICONO_SECCION: Record<string, IconName> = {
  General: 'home',
  Operaciones: 'briefcase',
  Consultas: 'search',
  Sistema: 'settings',
  Contabilidad: 'book',
}

/** Resto de módulos agrupados por su sección original (para Administrador/otros roles). */
function gruposRestantes(ocultarOperaciones = false): NavigationNode[] {
  const grupos = new Map<string, NavigationNode>()
  for (const modulo of navModules) {
    if (modulo.slug === 'dashboard' || SLUGS_REUBICADOS.has(modulo.slug)) continue
    if (ocultarOperaciones && modulo.section === 'Operaciones') continue
    const existente = grupos.get(modulo.section)
    if (existente) existente.children?.push(leaf(modulo.slug))
    else
      grupos.set(modulo.section, {
        key: `seccion-${modulo.section}`,
        label: modulo.section,
        icon: ICONO_SECCION[modulo.section] ?? 'briefcase',
        children: [leaf(modulo.slug)],
      })
  }
  return [...grupos.values()]
}

function hasAuthorized(node: NavigationNode, autorizados: Set<string>): boolean {
  if (node.slug) return node.slug === 'dashboard' || autorizados.has(node.slug)
  return (node.children ?? []).some((hijo) => hasAuthorized(hijo, autorizados))
}

function podar(node: NavigationNode, autorizados: Set<string>): NavigationNode | null {
  if (node.placeholder) return { ...node, children: [] }
  if (node.slug) return hasAuthorized(node, autorizados) ? node : null
  if (!hasAuthorized(node, autorizados)) return null
  const hijos = (node.children ?? [])
    .map((hijo) => podar(hijo, autorizados))
    .filter((hijo): hijo is NavigationNode => hijo !== null)
  return { ...node, children: hijos }
}

/**
 * Colapsa cadenas de un solo hijo: si un grupo tiene exactamente un hijo, ese
 * hijo reemplaza al grupo (repetido hacia abajo). Así un grupo con un único
 * apartado no obliga a expandir un nivel que no aporta opciones.
 */
function colapsar(node: NavigationNode): NavigationNode {
  const hijos = node.children ?? []
  if (!node.placeholder && hijos.length === 1) return colapsar(hijos[0])
  if (hijos.length === 0) return node
  return { ...node, children: hijos.map(colapsar) }
}

/** Secciones genéricas que el rol Contador no debe ver como menú desplegable. */
const SECCIONES_OCULTAS_CONTADOR = new Set(['seccion-General', 'seccion-Operaciones'])

const sub = (slug: ModuleSlug, key: string, label: string, icon: IconName): NavigationNode => ({
  key,
  label,
  icon,
  slug,
})

/** Menú desplegable propio del Supervisor (7 módulos principales). */
const GRUPOS_SUPERVISOR: NavigationNode[] = [
  {
    key: 'sup-dashboard',
    label: 'Dashboard',
    icon: 'home',
    children: [
      sub('dashboard', 'sup-dash-resumen', 'Resumen general', 'home'),
      sub('estadisticas', 'sup-dash-stats', 'Estadísticas de la empresa', 'bar-chart'),
    ],
  },
  {
    key: 'sup-usuarios',
    label: 'Usuarios',
    icon: 'users',
    children: [
      sub('usuarios-activos', 'sup-usuarios-list', 'Usuarios de la empresa', 'users'),
      sub('usuarios-activos', 'sup-usuarios-crear', 'Crear y editar usuarios', 'user-plus'),
      sub('usuarios-activos', 'sup-usuarios-estado', 'Activar / desactivar cuentas', 'lock'),
    ],
  },
  {
    key: 'sup-reportes',
    label: 'Reportes',
    icon: 'file-text',
    children: [
      sub('reportes-contables', 'sup-rep-contables', 'Reportes contables', 'book'),
      sub('descarga-reportes', 'sup-rep-descarga', 'Descargar reportes', 'download'),
      sub('consulta-ventas', 'sup-rep-ventas', 'Ventas', 'cart'),
      sub('consulta-cobros', 'sup-rep-cobros', 'Cobros', 'wallet'),
    ],
  },
  {
    key: 'sup-modulos',
    label: 'Módulos habilitados',
    icon: 'lock',
    children: [
      sub('modulos-habilitados', 'sup-mod-disponibles', 'Módulos de la empresa', 'lock'),
      sub('modulos-habilitados', 'sup-mod-permisos', 'Permisos de uso', 'key'),
    ],
  },
  {
    key: 'sup-empresa',
    label: 'Empresa',
    icon: 'briefcase',
    children: [
      sub('empresa', 'sup-emp-info', 'Información empresarial', 'briefcase'),
      sub('empresa', 'sup-emp-editar', 'Actualizar datos', 'edit'),
    ],
  },
  {
    key: 'sup-suscripcion',
    label: 'Suscripción',
    icon: 'wallet',
    children: [
      sub('suscripcion', 'sup-sus-plan', 'Plan contratado', 'wallet'),
      sub('suscripcion', 'sup-sus-estado', 'Vigencia y estado', 'check-circle'),
    ],
  },
]

/** Árbol de navegación visible para el conjunto de módulos autorizados. */
export function navigationFor(modulosAutorizados: string[], rol?: UserRole): NavigationNode[] {
  const autorizados = new Set(modulosAutorizados)

  const raizBase =
    rol === 'supervisor'
      ? GRUPOS_SUPERVISOR
      : [
          leaf('dashboard'),
          grupoReporteGlobal,
          grupoContabilidadGeneral,
          grupoCuentasPorPagar,
          grupoCuentasPorCobrar,
          ...gruposRestantes(rol === 'admin' || rol === undefined),
        ]

  let visibles = raizBase
    .map((nodo) => podar(nodo, autorizados))
    .filter((nodo): nodo is NavigationNode => nodo !== null)
  if (rol === 'contador') {
    visibles = visibles.filter((nodo) => !SECCIONES_OCULTAS_CONTADOR.has(nodo.key))
  }
  return visibles.map(colapsar)
}

/** Primer slug navegable dentro de un nodo (para el modo contraído). */
export function primerSlug(node: NavigationNode): ModuleSlug | undefined {
  if (node.slug) return node.slug
  for (const hijo of node.children ?? []) {
    const encontrado = primerSlug(hijo)
    if (encontrado) return encontrado
  }
  return undefined
}

/** ¿El nodo contiene (en cualquier nivel) el slug indicado? */
export function contieneSlug(node: NavigationNode, slug: string): boolean {
  if (node.slug === slug) return true
  return (node.children ?? []).some((hijo) => contieneSlug(hijo, slug))
}

/** Claves de los ancestros de un slug, para abrir automáticamente su rama. */
export function clavesAncestras(nodos: NavigationNode[], slug: string): string[] {
  for (const nodo of nodos) {
    if (nodo.slug === slug) return []
    if ((nodo.children ?? []).some((hijo) => contieneSlug(hijo, slug))) {
      return [nodo.key, ...clavesAncestras(nodo.children ?? [], slug)]
    }
  }
  return []
}
