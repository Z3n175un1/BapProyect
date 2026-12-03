import { useEffect, useMemo, useState } from 'react'
import Icon from '../ui/Icon'
import { useAuth } from '../../context/AuthContext'
import {
  clavesAncestras,
  contieneSlug,
  navigationFor,
  primerSlug,
  type NavigationNode,
} from '../../data/navTree'
import { HOME_ROUTE } from '../../utils/routes'
import { initialsOf, roleLabel } from '../../utils/format'
import { temaDeRol } from '../../utils/roleTheme'
import logoNew from '../../assets/loadingspinner.png'

type NodoNavProps = {
  nodo: NavigationNode
  depth: number
  activeSlug: string
  abiertos: Set<string>
  alternar: (key: string) => void
  collapsed: boolean
  onNavigate: () => void
  acento: string
}

/** Renderiza un nodo del menÃº: grupo desplegable, subapartado o mÃ³dulo. */
function NodoNav({ nodo, depth, activeSlug, abiertos, alternar, collapsed, onNavigate, acento }: NodoNavProps) {
  const hijos = nodo.children ?? []
  const tieneHijos = hijos.length > 0
  const activo = nodo.slug === activeSlug
  const ramaActiva = contieneSlug(nodo, activeSlug)
  const abierto = abiertos.has(nodo.key)
  const href = nodo.slug === 'dashboard' ? HOME_ROUTE : nodo.slug ? `#/${nodo.slug}` : undefined

  if (collapsed) {
    if (depth > 0) return null
    const destino = primerSlug(nodo)
    const destinoHref = destino === 'dashboard' ? HOME_ROUTE : destino ? `#/${destino}` : undefined
    if (!destinoHref) {
      return (
        <div className="flex justify-center rounded-xl py-2.5 text-navy-400 opacity-60" title={nodo.label}>
          <Icon name={nodo.icon} className="h-5 w-5" />
        </div>
      )
    }
    return (
      <a
        href={destinoHref}
        onClick={onNavigate}
        title={nodo.label}
        className={`flex justify-center rounded-xl py-2.5 transition-colors ${
          ramaActiva ? 'bg-white/10 text-white' : 'text-navy-200 hover:bg-white/5 hover:text-white'
        }`}
      >
        <Icon name={nodo.icon} className="h-5 w-5" />
      </a>
    )
  }

  if (nodo.placeholder) {
    return (
      <div
        className="flex items-center gap-3 rounded-xl py-1.5 text-navy-400 opacity-70"
        style={{ paddingLeft: 12 + depth * 16 }}
      >
        <Icon name={nodo.icon} className="h-4 w-4 shrink-0" />
        <span className="flex-1 text-[13px]">{nodo.label}</span>
        <span className="rounded-full bg-white/5 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-navy-400">
          Pronto
        </span>
      </div>
    )
  }

  const paddingLeft = 12 + depth * 16
  const base = 'group relative flex w-full items-center gap-3 rounded-xl transition-all duration-200'
  const size =
    depth === 0
      ? 'py-2.5 text-sm font-semibold'
      : depth === 1
        ? 'py-2 text-sm font-medium'
        : 'py-1.5 text-[13px] font-normal'
  const color = activo
    ? 'bg-white/10 text-white shadow-inner shadow-white/5'
    : ramaActiva
      ? 'text-white'
      : 'text-navy-200 hover:bg-white/5 hover:text-white'
  const icono = (
    <Icon
      name={nodo.icon}
      style={activo || ramaActiva ? { color: acento } : undefined}
      className={`shrink-0 transition-colors ${depth === 0 ? 'h-5 w-5' : 'h-4 w-4'} ${
        activo || ramaActiva ? '' : 'text-navy-300 group-hover:text-white'
      }`}
    />
  )

  if (!tieneHijos) {
    return (
      <a
        href={href}
        onClick={onNavigate}
        aria-current={activo ? 'page' : undefined}
        className={`${base} ${size} ${color}`}
        style={{ paddingLeft }}
      >
        {activo && <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full" style={{ backgroundColor: acento }} />}
        {icono}
        <span className="flex-1">{nodo.label}</span>
      </a>
    )
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => alternar(nodo.key)}
        aria-expanded={abierto}
        className={`${base} ${size} ${color}`}
        style={{ paddingLeft }}
      >
        {ramaActiva && <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full" style={{ backgroundColor: acento }} />}
        {icono}
        <span className="flex-1 text-left">{nodo.label}</span>
        <Icon
          name="chevron-down"
          className={`h-3.5 w-3.5 shrink-0 text-navy-400 transition-transform duration-200 ${abierto ? '' : '-rotate-90'}`}
        />
      </button>
      {abierto && (
        <ul className="mt-0.5 space-y-0.5">
          {hijos.map((hijo) => (
            <li key={hijo.key}>
              <NodoNav
                nodo={hijo}
                depth={depth + 1}
                activeSlug={activeSlug}
                abiertos={abiertos}
                alternar={alternar}
                collapsed={collapsed}
                onNavigate={onNavigate}
                acento={acento}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

type SidebarProps = {
  collapsed: boolean
  mobileOpen: boolean
  activeSlug: string
  onToggleCollapse: () => void
  onCloseMobile: () => void
}

/** NavegaciÃ³n lateral (Workday-style) colapsable y adaptada a pantallas pequeÃ±as. */
export default function Sidebar({
  collapsed,
  mobileOpen,
  activeSlug,
  onToggleCollapse,
  onCloseMobile,
}: SidebarProps) {
  const { user, modulos, logout } = useAuth()
  const tema = temaDeRol(user?.role)
  /* MÃ³dulos efectivos de la sesiÃ³n (A06 desde el backend; fuentes reales). */
  const grupos = useMemo(() => navigationFor(modulos, user?.role), [modulos, user?.role])
  const [abiertos, setAbiertos] = useState<Set<string>>(new Set())

  useEffect(() => {
    const claves = clavesAncestras(grupos, activeSlug)
    if (claves.length === 0) return
    setAbiertos((prev) => {
      const siguiente = new Set(prev)
      claves.forEach((clave) => siguiente.add(clave))
      return siguiente
    })
  }, [grupos, activeSlug])

  const alternar = (clave: string) =>
    setAbiertos((prev) => {
      const siguiente = new Set(prev)
      if (siguiente.has(clave)) siguiente.delete(clave)
      else siguiente.add(clave)
      return siguiente
    })

  const handleLogout = () => {
    logout()
    onCloseMobile()
    window.location.hash = HOME_ROUTE
  }

  return (
    <>
      <div
        className={`fixed inset-0 z-30 bg-navy-950/60 backdrop-blur-sm transition-opacity duration-300 lg:hidden ${
          mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 transform flex-col text-navy-100 shadow-2xl shadow-navy-950/40 transition-all duration-300 lg:translate-x-0 lg:shadow-none ${
          collapsed ? 'lg:w-[76px]' : 'lg:w-64'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
        style={{ background: tema.sidebar }}
        aria-label="NavegaciÃ³n principal"
      >
        <div
          className={`flex h-16 items-center gap-3 border-b border-white/10 px-4 ${
            collapsed ? 'lg:justify-center lg:px-0' : ''
          }`}
        >
          <span
            className={`flex h-10 shrink-0 items-center overflow-hidden rounded-xl bg-white px-2 shadow-md shadow-black/25 ${
              collapsed ? 'lg:px-0' : ''
            }`}
          >
            <img
              src={logoNew}
              alt="BAP SRL"
              className={`h-6 w-auto object-contain ${collapsed ? 'lg:h-9 lg:w-9 lg:object-cover' : ''}`}
              style={collapsed ? { objectPosition: '88% 50%' } : undefined}
            />
          </span>
          <div className={collapsed ? 'lg:hidden' : ''}>
            <p className="text-sm font-semibold leading-tight text-white">VisualGas</p>
            <p className="text-[10px] uppercase tracking-widest text-pineapple-400">BAP SRL</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="space-y-0.5">
            {grupos.map((nodo) => (
              <li key={nodo.key}>
                <NodoNav
                  nodo={nodo}
                  depth={0}
                  activeSlug={activeSlug}
                  abiertos={abiertos}
                  alternar={alternar}
                  collapsed={collapsed}
                  onNavigate={onCloseMobile}
                  acento={tema.acento}
                />
              </li>
            ))}
          </ul>
        </nav>

        <div className="border-t border-white/10 p-3">
          <button
            type="button"
            onClick={handleLogout}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-navy-200 transition-all duration-200 hover:bg-white/5 hover:text-pineapple-300 ${
              collapsed ? 'lg:justify-center lg:px-0' : ''
            }`}
            title={collapsed ? 'Cerrar sesiÃ³n' : undefined}
          >
            <Icon name="log-out" className="h-5 w-5 shrink-0" />
            <span className={collapsed ? 'lg:hidden' : ''}>Cerrar sesión</span>
          </button>

          {user && (
            <div
              className={`mt-3 flex items-center gap-3 rounded-xl bg-white/5 p-2 ${
                collapsed ? 'lg:hidden' : ''
              }`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pineapple-400 text-sm font-bold text-navy-950">
                {initialsOf(user.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">{user.name}</p>
                <p className="truncate text-[10px] text-navy-300">{roleLabel(user.role)}</p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleCollapse}
            className="mt-3 hidden w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-navy-300 transition-colors duration-200 hover:bg-white/5 hover:text-white lg:flex"
            aria-label={collapsed ? 'Expandir menÃº' : 'Contraer menÃº'}
          >
            <Icon name="chevrons-left" className={`h-4 w-4 transition-transform duration-300 ${collapsed ? 'rotate-180' : ''}`} />
            {!collapsed && <span>Contraer</span>}
          </button>
        </div>
      </aside>
    </>
  )
}
