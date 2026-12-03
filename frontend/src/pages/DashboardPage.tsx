import DashboardLayout from '../components/layout/DashboardLayout'
import ModulePlaceholder, { RestrictedModule } from '../components/layout/ModulePlaceholder'
import Icon, { type IconName } from '../components/ui/Icon'
import QuickActions from '../components/dashboard/QuickActions'
import UsersModule from '../components/modules/UsersModule'
import DailyEarningsModule from '../components/modules/DailyEarningsModule'
import ModulosHabilitadosModule from '../components/modules/ModulosHabilitadosModule'
import RespaldosModule from '../components/modules/RespaldosModule'
import GestionClientesModule from '../components/modules/GestionClientesModule'
import CxcModule from '../components/modules/CxcModule'
import SuscripcionesModule from '../components/modules/SuscripcionesModule'
import LogModule from '../components/modules/LogModule'
import RolesModule from '../components/modules/RolesModule'
import ReportesModule from '../components/modules/ReportesModule'
import ReporteGlobalModule from '../components/modules/ReporteGlobalModule'
import {
  PlanCuentasModule,
  LibroContableModule,
  PeriodosContablesModule,
  ComprobantesModule,
  ReportesContablesModule,
  DescargaReportesModule,
  GraficosEstadisticosModule,
} from '../components/modules/ContabilidadModule'
import AsistenteModule from '../components/modules/AsistenteModule'
import EstadisticasModule from '../components/modules/EstadisticasModule'
import CajaModule from '../components/modules/CajaModule'
import VentasModule from '../components/modules/VentasModule'
import ConsultaActividadesModule from '../components/modules/ConsultaActividadesModule'
import ConsultaInformacionModule from '../components/modules/ConsultaInformacionModule'
import RegistroOperacionesAutorizadasModule from '../components/modules/RegistroOperacionesAutorizadasModule'
import ConsultaVentasModule from '../components/modules/ConsultaVentasModule'
import ConsultaCobrosModule from '../components/modules/ConsultaCobrosModule'
import ConsultaComprobantesModule from '../components/modules/ConsultaComprobantesModule'
import InventarioModule from '../components/modules/InventarioModule'
import { ProveedoresModule, ComprasModule, CxpModule, CajasBancosModule } from '../components/modules/ComercialModules'
import EmpresaModule from '../components/modules/EmpresaModule'

import { quickAccessAllowed, findModule, isModuleRoute } from '../data/navModules'
import { quickActions } from '../data/quickActions'
import { obtenerDashboard, type DashboardRespuesta } from '../services/dashboardApi'
import type { ModuleLink, ModuleSlug } from '../types/dashboard'
import { useAuth } from '../context/AuthContext'
import { useEffect, useState } from 'react'

type DashboardPageProps = {
  activeSlug: string
}

export default function DashboardPage({ activeSlug }: DashboardPageProps) {
  const { modulos } = useAuth()

  /* El módulo "contabilidad" clásico fue reemplazado por el módulo contable
   * oficial conectado a la BD: la ruta vieja cae en el plan de cuentas. */
  const ruta = activeSlug === 'contabilidad' ? 'plan-cuentas' : activeSlug

  /* Módulos clásicos del catálogo o rutas extras habilitadas por el backend. */
  const activo: ModuleSlug = isModuleRoute(ruta)
    ? ruta
    : modulos.includes(ruta)
      ? (ruta as ModuleSlug)
      : 'dashboard'

  return (
    <DashboardLayout activeSlug={activo}>
      {activo === 'dashboard' ? <DashboardView /> : <ModuleRoute slug={activo} />}
    </DashboardLayout>
  )
}

/** Guard de ruta REAL por módulos de la sesión (el backend revalida después). */
function ModuleRoute({ slug }: { slug: ModuleSlug }) {
  const module: ModuleLink | undefined = findModule(slug)
  const { modulos } = useAuth()

  if (!module || module.slug === 'dashboard') return null

  /* Ocultar por frontend NO es seguridad: cada API lo vuelve a validar. */
  if (!quickAccessAllowed(slug, modulos)) return <RestrictedModule module={module} />

  if (module.slug === 'usuarios-activos') return <UsersModule />
  if (module.slug === 'ganancias-del-dia') return <DailyEarningsModule module={module} />
  if (module.slug === 'modulos-habilitados') return <ModulosHabilitadosModule module={module} />
  if (module.slug === 'respaldos') return <RespaldosModule module={module} />
  if (module.slug === 'gestion-clientes') return <GestionClientesModule module={module} />
  if (module.slug === 'gestion-cobros') return <CxcModule module={module} />
  if (module.slug === 'suscripcion') return <SuscripcionesModule module={module} />
  if (module.slug === 'log') return <LogModule module={module} />
  if (module.slug === 'creacion-roles') return <RolesModule module={module} />
  if (module.slug === 'reportes') return <ReportesModule module={module} />
  if (module.slug === 'reporte-global') return <ReporteGlobalModule module={module} />
  if (module.slug === 'plan-cuentas') return <PlanCuentasModule module={module} />
  if (module.slug === 'libro-contable') return <LibroContableModule module={module} />
  if (module.slug === 'periodos-contables') return <PeriodosContablesModule module={module} />
  if (module.slug === 'comprobantes') return <ComprobantesModule module={module} />
  if (module.slug === 'reportes-contables') return <ReportesContablesModule module={module} />
  if (module.slug === 'descarga-reportes') return <DescargaReportesModule module={module} />
  if (module.slug === 'graficos-estadisticos') return <GraficosEstadisticosModule module={module} />
  if (module.slug === 'asistente') return <AsistenteModule module={module} />
  if (module.slug === 'estadisticas') return <EstadisticasModule module={module} />
  if (module.slug === 'registro-ingresos') return <CajaModule module={module} tipo="INGRESO" />
  if (module.slug === 'registro-egresos') return <CajaModule module={module} tipo="EGRESO" />
  if (module.slug === 'gestion-ventas') return <VentasModule module={module} />
  if (module.slug === 'inventario') return <InventarioModule module={module} />
  if (module.slug === 'consulta-actividades') return <ConsultaActividadesModule module={module} />
  if (module.slug === 'consulta-informacion') return <ConsultaInformacionModule module={module} />
  if (module.slug === 'registro-operaciones-autorizadas') return <RegistroOperacionesAutorizadasModule module={module} />
  if (module.slug === 'consulta-ventas') return <ConsultaVentasModule module={module} />
  if (module.slug === 'consulta-cobros') return <ConsultaCobrosModule module={module} />
  if (module.slug === 'consulta-comprobantes') return <ConsultaComprobantesModule module={module} />
  if (module.slug === 'proveedores') return <ProveedoresModule module={module} />
  if (module.slug === 'compras') return <ComprasModule module={module} />
  if (module.slug === 'cuentas-por-pagar') return <CxpModule module={module} />
  if (module.slug === 'cajas-bancos') return <CajasBancosModule module={module} />
  if (module.slug === 'empresa') return <EmpresaModule module={module} />

  return <ModulePlaceholder module={module} />
}

const ACENTOS = [
  { icono: 'bg-sky-50 text-sky-600', barra: 'from-sky-400 to-sky-600' },
  { icono: 'bg-emerald-50 text-emerald-600', barra: 'from-emerald-400 to-emerald-600' },
  { icono: 'bg-pineapple-50 text-pineapple-600', barra: 'from-pineapple-400 to-pineapple-600' },
  { icono: 'bg-violet-50 text-violet-600', barra: 'from-violet-400 to-violet-600' },
  { icono: 'bg-indigo-50 text-indigo-600', barra: 'from-indigo-400 to-indigo-600' },
  { icono: 'bg-rose-50 text-rose-600', barra: 'from-rose-400 to-rose-600' },
]

function DashboardView() {
  const { user, modulos, token } = useAuth()
  const now = new Date()
  const today = now.toLocaleDateString('es-BO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const hour = now.getHours()
  const greeting = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches'
  const firstName = user?.name.split(' ')[0] ?? ''

  const [cargando, setCargando] = useState(true)
  const [datos, setDatos] = useState<DashboardRespuesta | null>(null)
  const [error, setError] = useState<string | undefined>()

  useEffect(() => {
    let vigente = true
    if (!token) return
    obtenerDashboard(token)
      .then((r) => { if (vigente) setDatos(r) })
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : undefined) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [token])

  const rolTexto = datos ? { ADMINISTRADOR: 'Administrador', CONTADOR: 'Contador', OPERADOR: 'Operador' }[datos.rol] : 'Sistema'
  const destacados = datos ? destacadosDe(datos.rol, datos.kpi) : []

  return (
    <div className="animate-blurred-fade-in space-y-6">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-950 via-navy-900 to-indigo-900 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-pineapple-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-sky-400/20 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-pineapple-300 ring-1 ring-white/20">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              {rolTexto} · datos en vivo
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              {greeting}, {firstName}
            </h1>
            <p className="mt-1.5 flex items-center gap-1.5 text-sm capitalize text-navy-200">
              <Icon name="calendar" className="h-4 w-4 text-navy-300" />
              {today}
            </p>
          </div>
          {destacados.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {destacados.map((item) => (
                <div key={item.etiqueta} className="rounded-2xl bg-white/10 px-5 py-3 ring-1 ring-white/15 backdrop-blur">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-navy-200">{item.etiqueta}</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-white">{item.valor}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          <section aria-label="Indicadores clave">
            <div className="mb-3 flex items-center gap-2">
              <span className="h-5 w-1 rounded-full bg-pineapple-400" />
              <h2 className="text-sm font-bold uppercase tracking-widest text-navy-500">
                Indicadores {datos ? { ADMINISTRADOR: 'de la plataforma', CONTADOR: 'contables', OPERADOR: 'de cartera' }[datos.rol] : 'clave'}
              </h2>
            </div>
            {cargando ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-32 animate-pulse rounded-2xl bg-white ring-1 ring-navy-100" />
                ))}
              </div>
            ) : error ? (
              <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-600 ring-1 ring-red-200">{error}</p>
            ) : datos ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {kpisDe(datos.rol, datos.kpi).map((kpi, index) => {
                    const acento = ACENTOS[index % ACENTOS.length]
                    return (
                      <article
                        key={kpi.etiqueta}
                        className="group animate-fade-in-up rounded-2xl bg-white p-5 shadow-sm ring-1 ring-navy-100 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:ring-pineapple-200"
                        style={{ animationDelay: `${index * 80}ms` }}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-xs font-bold uppercase tracking-widest text-navy-400">{kpi.etiqueta}</p>
                          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset ring-white/40 ${acento.icono}`}>
                            <Icon name={kpi.icono} className="h-5 w-5" />
                          </span>
                        </div>
                        <p className="mt-3 text-2xl font-bold tracking-tight tabular-nums text-navy-950">{kpi.valor}</p>
                        {kpi.detalle && <p className="mt-1.5 text-xs text-navy-400">{kpi.detalle}</p>}
                        <div className="mt-3 h-1 overflow-hidden rounded-full bg-navy-50">
                          <div className={`h-full rounded-full bg-gradient-to-r ${acento.barra} transition-all duration-700`} style={{ width: `${Math.min(100, 35 + index * 11)}%` }} />
                        </div>
                      </article>
                    )
                  })}
                </div>
                {datos.serie.length > 0 && <GraficoSerie serie={datos.serie} />}
              </>
            ) : null}
          </section>

          {datos && datos.actividad.length > 0 && (
            <section className="animate-fade-in-up rounded-2xl bg-white p-5 shadow-sm ring-1 ring-navy-100 sm:p-6" style={{ animationDelay: '300ms' }}>
              <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-navy-900">
                    {datos.rol === 'CONTADOR' ? 'Últimos movimientos del libro' : datos.rol === 'OPERADOR' ? 'Últimos documentos de venta' : 'Últimos pagos registrados'}
                  </h2>
                  <p className="mt-0.5 text-sm text-navy-500">Actividad real de la base de datos</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-50 px-3 py-1 text-[11px] font-semibold text-navy-500">
                  <Icon name="clock" className="h-3 w-3" />
                  Reciente
                </span>
              </header>
              <ul className="mt-4 space-y-2">
                {datos.actividad.map((item, i) => (
                  <li
                    key={`${item.titulo}-${i}`}
                    className="flex items-start gap-3 rounded-xl border border-transparent p-3 transition-colors hover:border-navy-100 hover:bg-navy-50/60"
                  >
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-navy-500 ring-1 ring-navy-100">
                      <Icon name={datos.rol === 'OPERADOR' ? 'receipt' : datos.rol === 'CONTADOR' ? 'book' : 'wallet'} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-navy-900">{item.titulo}</p>
                      <p className="truncate text-xs text-navy-500" title={item.detalle}>{item.detalle}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-navy-50 px-2.5 py-0.5 text-[11px] font-medium text-navy-500">
                      {new Date(`${item.fecha}T00:00:00`).toLocaleDateString('es-BO', { day: '2-digit', month: 'short' })}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="min-w-0 space-y-6" aria-label="Panel complementario">
          <QuickActions actions={quickActions.filter((action) => quickAccessAllowed(action.slug, modulos))} />
          {datos && <MiniAlerts rol={datos.rol} kpi={datos.kpi} />}
        </aside>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* KPIs por rol (composición real del endpoint /dashboard)             */
/* ------------------------------------------------------------------ */
const bs2 = (n: number) => `Bs ${n.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

type KpiVista = { etiqueta: string; valor: string; icono: IconName; detalle?: string }

function kpisDe(rol: string, kpi: Record<string, number | string | null>): KpiVista[] {
  const num = (clave: string) => Number(kpi[clave] ?? 0)
  const dinero = (clave: string) => bs2(num(clave))

  if (rol === 'ADMINISTRADOR') {
    return [
      { etiqueta: 'Empresas registradas', valor: String(num('empresas')), icono: 'briefcase', detalle: `${num('empresas_activas')} con suscripción activa` },
      { etiqueta: 'Suscripciones pendientes', valor: String(num('suscripciones_pendientes')), icono: 'clock' },
      { etiqueta: 'Ingreso total', valor: dinero('ingreso_total'), icono: 'wallet' },
      { etiqueta: 'Ingreso del mes', valor: dinero('ingreso_mes_actual'), icono: 'trending-up' },
      { etiqueta: 'Usuarios activos', valor: `${num('usuarios_activos')} / ${num('usuarios_total')}`, icono: 'users' },
      { etiqueta: 'Pagos pendientes', valor: String(num('pagos_pendientes')), icono: 'receipt' },
    ]
  }
  if (rol === 'CONTADOR') {
    return [
      { etiqueta: 'Ingresos', valor: dinero('ingresos'), icono: 'trending-up' },
      { etiqueta: 'Gastos', valor: dinero('gastos'), icono: 'trending-down' },
      { etiqueta: 'Resultado', valor: dinero('resultado'), icono: 'wallet' },
      { etiqueta: 'Activo total', valor: dinero('activo'), icono: 'bar-chart' },
      { etiqueta: 'Comprobantes', valor: `${num('comprobantes_contabilizados')} / ${num('comprobantes_total')}`, icono: 'receipt', detalle: `${num('comprobantes_borrador')} en borrador · ${num('comprobantes_anulados')} anulados` },
      { etiqueta: 'Periodo abierto', valor: String(kpi['periodo_abierto'] ?? 'Ninguno'), icono: 'calendar' },
    ]
  }
  return [
    { etiqueta: 'Clientes', valor: String(num('clientes')), icono: 'users' },
    { etiqueta: 'Documentos de venta', valor: String(num('documentos')), icono: 'receipt', detalle: `${num('documentos_saldados')} saldados` },
    { etiqueta: 'Cartera BOB', valor: dinero('cartera_bob'), icono: 'wallet', detalle: `Cobrado ${bs2(num('cobrado_bob'))}` },
    { etiqueta: 'Cartera USD', valor: `$ ${num('cartera_usd').toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, icono: 'wallet' },
    { etiqueta: 'Vencidos', valor: String(num('vencidos')), icono: 'alert-triangle', detalle: `Saldo vencido ${bs2(num('saldo_vencido_bob'))}` },
  ]
}

/** Destacados del hero (según rol). */
function destacadosDe(rol: string, kpi: Record<string, number | string | null>): Array<{ etiqueta: string; valor: string }> {
  const num = (clave: string) => Number(kpi[clave] ?? 0)
  if (rol === 'ADMINISTRADOR') {
    return [
      { etiqueta: 'Ingreso total', valor: bs2(num('ingreso_total')) },
      { etiqueta: 'Ingreso del mes', valor: bs2(num('ingreso_mes_actual')) },
    ]
  }
  if (rol === 'CONTADOR') {
    return [
      { etiqueta: 'Resultado', valor: bs2(num('resultado')) },
      { etiqueta: 'Ingresos', valor: bs2(num('ingresos')) },
    ]
  }
  return [
    { etiqueta: 'Cartera BOB', valor: bs2(num('cartera_bob')) },
    { etiqueta: 'Cobrado', valor: bs2(num('cobrado_bob')) },
  ]
}

/* ------------------------------------------------------------------ */
/* Gráfico de serie (ingresos plataforma / resultado contable)         */
/* ------------------------------------------------------------------ */
function GraficoSerie({ serie }: { serie: Array<{ mes: string; valor: number }> }) {
  const max = Math.max(1, ...serie.map((p) => Math.abs(p.valor)))
  return (
    <section className="animate-fade-in-up mt-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-navy-100 sm:p-6" style={{ animationDelay: '200ms' }}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-navy-900">Evolución mensual</h2>
          <p className="mt-0.5 text-sm text-navy-500">Datos agregados de la base de datos</p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-navy-400">
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-pineapple-400" /> Positivo</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-red-400" /> Negativo</span>
        </div>
      </header>
      <div className="relative mt-6 h-52">
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
          {[0, 1, 2, 3].map((linea) => (
            <div key={linea} className="border-t border-dashed border-navy-100" />
          ))}
        </div>
        <div className="relative flex h-full items-end gap-2">
          {serie.map((p) => (
            <div key={p.mes} className="group flex h-full flex-1 flex-col justify-end" title={`${p.mes}: ${bs2(p.valor)}`}>
              <div className="flex h-full items-end justify-center">
                <div
                  className={`w-full max-w-[22px] rounded-t-md transition-all duration-500 group-hover:opacity-80 ${
                    p.valor >= 0
                      ? 'bg-gradient-to-t from-pineapple-600 to-pineapple-300'
                      : 'bg-gradient-to-t from-red-500 to-red-300'
                  }`}
                  style={{ height: `${Math.max(2, (Math.abs(p.valor) / max) * 100)}%` }}
                />
              </div>
              <p className="mt-2 text-center text-[10px] font-medium text-navy-400 sm:text-xs">
                {p.mes.slice(5)}/{p.mes.slice(2, 4)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Alertas operativas reales según rol                                 */
/* ------------------------------------------------------------------ */
function MiniAlerts({ rol, kpi }: { rol: string; kpi: Record<string, number | string | null> }) {
  const num = (clave: string) => Number(kpi[clave] ?? 0)
  const alertas: Array<{ titulo: string; texto: string; color: string }> = []

  if (rol === 'ADMINISTRADOR') {
    if (num('pagos_pendientes') > 0) {
      alertas.push({ titulo: 'Pagos por aprobar', texto: `${num('pagos_pendientes')} pago(s) esperan confirmación en Suscripciones.`, color: 'bg-pineapple-400' })
    }
    if (num('suscripciones_pendientes') > 0) {
      alertas.push({ titulo: 'Suscripciones pendientes', texto: `${num('suscripciones_pendientes')} empresa(s) sin activar su plan.`, color: 'bg-pineapple-400' })
    }
  } else if (rol === 'CONTADOR') {
    if (num('comprobantes_borrador') > 0) {
      alertas.push({ titulo: 'Borradores pendientes', texto: `${num('comprobantes_borrador')} comprobante(s) en borrador por contabilizar.`, color: 'bg-pineapple-400' })
    }
    alertas.push({ titulo: 'Periodo abierto', texto: `${String(kpi['periodo_abierto'] ?? 'Ninguno')} · resultado ${bs2(num('resultado'))}.`, color: 'bg-emerald-400' })
  } else {
    if (num('vencidos') > 0) {
      alertas.push({ titulo: 'Cartera vencida', texto: `${num('vencidos')} documento(s) vencido(s) por ${bs2(num('saldo_vencido_bob'))}.`, color: 'bg-red-400' })
    }
    if (num('documentos') - num('documentos_saldados') > 0) {
      alertas.push({ titulo: 'Cobros en gestión', texto: `${num('documentos') - num('documentos_saldados')} documento(s) con saldo pendiente.`, color: 'bg-pineapple-400' })
    }
  }

  if (alertas.length === 0) {
    alertas.push({ titulo: 'Todo al día', texto: 'No hay pendientes que requieren tu atención.', color: 'bg-emerald-400' })
  }

  return (
    <section className="animate-fade-in-up rounded-2xl bg-navy-950 p-5 text-white shadow-sm" style={{ animationDelay: '550ms' }}>
      <header className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-pineapple-400/15 text-pineapple-300 ring-1 ring-pineapple-400/30">
          <Icon name="alert-triangle" className="h-4 w-4" />
        </span>
        <h2 className="text-base font-bold">Alertas operativas</h2>
      </header>

      <ul className="mt-4 space-y-3 text-sm">
        {alertas.map((a) => (
          <li key={a.titulo} className="flex items-start gap-3 rounded-xl bg-white/5 p-3">
            <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${a.color}`} />
            <p className="text-navy-100">
              <strong className="text-white">{a.titulo}</strong> · {a.texto}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
