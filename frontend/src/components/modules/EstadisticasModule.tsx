import { useEffect, useState } from 'react'
import Icon, { type IconName } from '../ui/Icon'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import { obtenerEstadisticas, type EstadisticasRespuesta } from '../../services/estadisticasApi'
import { ApiError } from '../../services/http'
import { Banner, Cargando, bs } from './ModulePrimitives'

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

const etiquetaMes = (mes: string) => {
  const [anio, numero] = mes.split('-')
  return `${MESES[Number(numero) - 1] ?? numero} ${anio.slice(2)}`
}

const COLOR_ESTADO: Record<string, string> = {
  aprobado: '#10b981',
  pagada: '#10b981',
  contabilizado: '#10b981',
  pendiente: '#f5b301',
  pendiente_pago: '#f5b301',
  borrador: '#94a3b8',
  rechazado: '#ef4444',
  anulado: '#ef4444',
  en_prorroga: '#0ea5e9',
  prorroga: '#0ea5e9',
}
const colorEstado = (estado: string) => COLOR_ESTADO[estado.toLowerCase()] ?? '#818cf8'

const clasePanel = 'rounded-2xl bg-white p-5 shadow-sm ring-1 ring-navy-100'

function Barra({ porcentaje, color = 'bg-gradient-to-r from-navy-700 to-navy-500' }: { porcentaje: number; color?: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-navy-50">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(100, Math.max(0, porcentaje))}%` }} />
    </div>
  )
}

function Donut({
  partes,
  centro,
  etiqueta,
}: {
  partes: Array<{ etiqueta: string; valor: number; color: string }>
  centro: string
  etiqueta: string
}) {
  const total = partes.reduce((acc, p) => acc + p.valor, 0)
  let acumulado = 0
  const cortes = partes.map((parte) => {
    const inicio = total > 0 ? (acumulado / total) * 100 : 0
    acumulado += parte.valor
    const fin = total > 0 ? (acumulado / total) * 100 : 0
    return `${parte.color} ${inicio}% ${fin}%`
  })
  const fondo = cortes.length > 0 ? `conic-gradient(${cortes.join(', ')})` : 'conic-gradient(#e2e8f0 0% 100%)'

  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative grid h-32 w-32 shrink-0 place-items-center rounded-full" style={{ background: fondo }}>
        <div className="grid h-20 w-20 place-items-center rounded-full bg-white text-center shadow-inner">
          <div>
            <p className="text-xl font-bold tabular-nums text-navy-950">{centro}</p>
            <p className="text-[9px] font-bold uppercase tracking-widest text-navy-400">{etiqueta}</p>
          </div>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-2">
        {partes.length === 0 && <li className="text-sm text-navy-400">Sin datos.</li>}
        {partes.map((parte) => (
          <li key={parte.etiqueta} className="flex items-center gap-2 text-sm">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: parte.color }} />
            <span className="min-w-0 flex-1 truncate capitalize text-navy-600">{parte.etiqueta}</span>
            <span className="font-bold tabular-nums text-navy-900">{parte.valor}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function GraficoIngresos({ serie }: { serie: Array<{ mes: string; total: number }> }) {
  const max = Math.max(1, ...serie.map((s) => s.total))
  const puntos = serie.map((s, i) => ({
    ...s,
    x: serie.length > 1 ? (i / (serie.length - 1)) * 100 : 50,
    y: 100 - (s.total / max) * 85 - 7,
  }))
  const linea = puntos.map((p) => `${p.x},${p.y}`).join(' ')
  const area = `0,100 ${linea} 100,100`

  if (serie.length === 0) {
    return <p className="py-14 text-center text-sm text-navy-400">Aún no hay pagos aprobados.</p>
  }

  return (
    <div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-44 w-full" aria-hidden="true">
        <defs>
          <linearGradient id="areaIngresos" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points={area} fill="url(#areaIngresos)" />
        <polyline
          points={linea}
          fill="none"
          stroke="#10b981"
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      <div className="mt-2 flex justify-between gap-1">
        {serie.map((punto) => (
          <span key={punto.mes} className="flex-1 text-center text-[10px] text-navy-400">
            {etiquetaMes(punto.mes)}
          </span>
        ))}
      </div>
    </div>
  )
}

function TarjetaProgreso({
  titulo,
  valor,
  detalle,
  porcentaje,
  icono,
  acento,
}: {
  titulo: string
  valor: string
  detalle: string
  porcentaje: number
  icono: IconName
  acento: string
}) {
  return (
    <article className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-navy-100">
      <div className="flex items-center gap-3">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${acento}`}>
          <Icon name={icono} className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-bold uppercase tracking-widest text-navy-400">{titulo}</p>
          <p className="text-lg font-bold tabular-nums text-navy-950">{valor}</p>
        </div>
        <span className="text-sm font-bold tabular-nums text-navy-500">{Math.round(porcentaje)}%</span>
      </div>
      <div className="mt-3">
        <Barra porcentaje={porcentaje} color="bg-gradient-to-r from-indigo-500 to-sky-400" />
        <p className="mt-1.5 text-[11px] text-navy-400">{detalle}</p>
      </div>
    </article>
  )
}

export default function EstadisticasModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [datos, setDatos] = useState<EstadisticasRespuesta | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()

  useEffect(() => {
    if (!token) return
    let vigente = true
    setCargando(true)
    obtenerEstadisticas(token)
      .then((r) => { if (vigente) setDatos(r) })
      .catch((e: unknown) => { if (vigente) setError(e instanceof ApiError ? e.message : 'No se pudieron cargar las estadísticas.') })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [token])

  const maxActividad = Math.max(1, ...(datos?.actividad.map((p) => p.total) ?? [1]))
  const estadosPago = Object.entries(datos?.pagos_por_estado ?? {}).map(([estado, detalle]) => ({
    etiqueta: estado,
    valor: detalle.total,
    monto: detalle.monto,
    color: colorEstado(estado),
  }))
  const estadosComprobante = Object.entries(datos?.comprobantes_por_estado ?? {}).map(([estado, total]) => ({
    etiqueta: estado,
    valor: total,
    color: colorEstado(estado),
  }))
  const maxMetodo = Math.max(1, ...(datos?.pagos_por_metodo.map((m) => m.total) ?? [1]))
  const maxEvento = Math.max(1, ...(datos?.eventos_por_tipo.map((e) => e.total) ?? [1]))
  const maxModulo = Math.max(1, ...(datos?.modulos_asignados.map((m) => m.total) ?? [1]))

  const kpi = datos?.kpi
  const pctEmpresas = kpi && kpi.empresas > 0 ? (kpi.empresas_activas / kpi.empresas) * 100 : 0
  const pctUsuarios = kpi && kpi.usuarios > 0 ? (kpi.usuarios_activos / kpi.usuarios) * 100 : 0
  const pctContab = kpi && kpi.comprobantes > 0 ? (kpi.comprobantes_contabilizados / kpi.comprobantes) * 100 : 0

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
              Panel en vivo
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{module.label}</h1>
            <p className="mt-1.5 text-sm text-navy-200">{module.description}</p>
            {datos && (
              <p className="mt-3 text-[11px] text-navy-300">
                Actualizado el {new Date(datos.generado_en).toLocaleString('es-BO')}
              </p>
            )}
          </div>
          {kpi && (
            <div className="flex gap-3">
              <div className="rounded-2xl bg-white/10 px-5 py-3 ring-1 ring-white/15 backdrop-blur">
                <p className="text-[10px] font-bold uppercase tracking-widest text-navy-200">Monto aprobado</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-white">{bs(kpi.monto_aprobado)}</p>
              </div>
              <div className="rounded-2xl bg-white/10 px-5 py-3 ring-1 ring-white/15 backdrop-blur">
                <p className="text-[10px] font-bold uppercase tracking-widest text-navy-200">Ticket promedio</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-pineapple-300">{bs(kpi.ticket_promedio)}</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {error && <Banner tipo="error">{error}</Banner>}
      {cargando || !datos || !kpi ? (
        <Cargando texto="Cargando estadísticas…" />
      ) : (
        <>
          {/* KPIs principales */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { titulo: 'Empresas', valor: String(kpi.empresas), detalle: `${kpi.empresas_activas} activas`, icono: 'briefcase' as IconName, acento: 'bg-sky-50 text-sky-600' },
              { titulo: 'Usuarios', valor: String(kpi.usuarios), detalle: `${kpi.usuarios_activos} activos`, icono: 'users' as IconName, acento: 'bg-emerald-50 text-emerald-600' },
              { titulo: 'Clientes', valor: String(kpi.clientes), detalle: `${kpi.documentos} documentos`, icono: 'id-card' as IconName, acento: 'bg-violet-50 text-violet-600' },
              { titulo: 'Suscripciones', valor: String(kpi.suscripciones_activas), detalle: `${kpi.suscripciones_pendientes} pendientes`, icono: 'wallet' as IconName, acento: 'bg-pineapple-50 text-pineapple-600' },
            ].map((item) => (
              <article key={item.titulo} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-navy-100">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-bold uppercase tracking-widest text-navy-400">{item.titulo}</p>
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${item.acento}`}>
                    <Icon name={item.icono} className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums text-navy-950">{item.valor}</p>
                <p className="mt-0.5 text-xs text-navy-400">{item.detalle}</p>
              </article>
            ))}
          </section>

          {/* Ratios */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <TarjetaProgreso titulo="Empresas activas" valor={`${kpi.empresas_activas}/${kpi.empresas}`} detalle={`${Math.round(pctEmpresas)}% de la base`} porcentaje={pctEmpresas} icono="briefcase" acento="bg-sky-50 text-sky-600" />
            <TarjetaProgreso titulo="Usuarios activos" valor={`${kpi.usuarios_activos}/${kpi.usuarios}`} detalle={`${Math.round(pctUsuarios)}% habilitados`} porcentaje={pctUsuarios} icono="users" acento="bg-emerald-50 text-emerald-600" />
            <TarjetaProgreso titulo="Tasa de cobro" valor={`${Math.round(kpi.tasa_cobro)}%`} detalle={`${datos.cartera.saldados} de ${datos.cartera.documentos} saldados`} porcentaje={kpi.tasa_cobro} icono="check-circle" acento="bg-pineapple-50 text-pineapple-600" />
            <TarjetaProgreso titulo="Comprobantes" valor={`${kpi.comprobantes_contabilizados}/${kpi.comprobantes}`} detalle={`${Math.round(pctContab)}% contabilizados`} porcentaje={pctContab} icono="receipt" acento="bg-violet-50 text-violet-600" />
          </section>

          {/* Charts */}
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <section className={clasePanel}>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-navy-900">Ingresos aprobados por mes</h2>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-600">
                  {bs(kpi.monto_aprobado)}
                </span>
              </div>
              <div className="mt-4">
                <GraficoIngresos serie={datos.ingresos_mensuales} />
              </div>
            </section>

            <section className={clasePanel}>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-navy-900">Actividad · 14 días</h2>
                <span className="text-[11px] text-navy-400">eventos de seguridad</span>
              </div>
              <div className="mt-4 flex h-44 items-end gap-1.5">
                {datos.actividad.map((punto) => (
                  <div key={punto.fecha} className="flex h-full flex-1 flex-col justify-end" title={`${punto.fecha}: ${punto.total}`}>
                    <div
                      className="w-full rounded-t bg-gradient-to-t from-indigo-600 to-sky-400 transition-opacity hover:opacity-80"
                      style={{ height: `${Math.max(3, (punto.total / maxActividad) * 100)}%` }}
                    />
                    <span className="mt-1 text-center text-[9px] text-navy-400">{punto.fecha.slice(8)}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Distribuciones */}
          <div className="grid gap-6 lg:grid-cols-3">
            <section className={clasePanel}>
              <h2 className="mb-4 text-sm font-bold text-navy-900">Pagos por estado</h2>
              <Donut partes={estadosPago} centro={String(kpi.pagos_totales)} etiqueta="pagos" />
            </section>
            <section className={clasePanel}>
              <h2 className="mb-4 text-sm font-bold text-navy-900">Comprobantes por estado</h2>
              <Donut partes={estadosComprobante} centro={String(kpi.comprobantes)} etiqueta="comprob." />
            </section>
            <section className={clasePanel}>
              <h2 className="text-sm font-bold text-navy-900">Pagos por método</h2>
              <ul className="mt-4 space-y-3">
                {datos.pagos_por_metodo.map((metodo) => (
                  <li key={metodo.metodo}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold capitalize text-navy-700">{metodo.metodo.replace(/_/g, ' ')}</span>
                      <span className="tabular-nums text-navy-500">{metodo.total}</span>
                    </div>
                    <div className="mt-1">
                      <Barra porcentaje={(metodo.total / maxMetodo) * 100} color="bg-gradient-to-r from-pineapple-500 to-pineapple-300" />
                    </div>
                  </li>
                ))}
                {datos.pagos_por_metodo.length === 0 && <li className="text-sm text-navy-400">Sin pagos registrados.</li>}
              </ul>
            </section>
          </div>

          {/* Cartera */}
          <section className="grid gap-4 sm:grid-cols-2">
            {[
              { titulo: 'Cartera en bolivianos', valor: bs(datos.cartera.saldo_bob), detalle: `${datos.cartera.documentos} documentos · ${datos.cartera.saldados} saldados`, gradiente: 'from-emerald-500 to-teal-600', icono: 'wallet' as IconName },
              { titulo: 'Cartera en dólares', valor: bs(datos.cartera.saldo_usd, 'USD'), detalle: 'Saldos pendientes en moneda extranjera', gradiente: 'from-sky-500 to-indigo-600', icono: 'globe' as IconName },
            ].map((item) => (
              <article key={item.titulo} className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${item.gradiente} p-5 text-white shadow-sm`}>
                <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10" />
                <div className="relative flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-white/70">{item.titulo}</p>
                    <p className="mt-2 text-2xl font-bold tabular-nums">{item.valor}</p>
                    <p className="mt-1 text-xs text-white/70">{item.detalle}</p>
                  </div>
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/15 ring-1 ring-white/20">
                    <Icon name={item.icono} className="h-4 w-4" />
                  </span>
                </div>
              </article>
            ))}
          </section>

          {/* Listas */}
          <div className="grid gap-6 lg:grid-cols-3">
            <section className={clasePanel}>
              <h2 className="text-sm font-bold text-navy-900">Eventos por tipo</h2>
              <ul className="mt-4 space-y-3">
                {datos.eventos_por_tipo.map((evento) => (
                  <li key={`${evento.tipo}-${evento.severidad}`}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <span className={`h-2 w-2 shrink-0 rounded-full ${evento.severidad === 'CRITICO' ? 'bg-red-500' : evento.severidad === 'ADVERTENCIA' ? 'bg-pineapple-400' : 'bg-sky-400'}`} />
                        <span className="truncate font-medium text-navy-700">{evento.tipo.replace(/_/g, ' ')}</span>
                      </span>
                      <span className="font-bold tabular-nums text-navy-900">{evento.total}</span>
                    </div>
                    <div className="mt-1">
                      <Barra porcentaje={(evento.total / maxEvento) * 100} color="bg-gradient-to-r from-indigo-500 to-sky-400" />
                    </div>
                  </li>
                ))}
                {datos.eventos_por_tipo.length === 0 && <li className="text-sm text-navy-400">Sin eventos.</li>}
              </ul>
            </section>

            <section className={clasePanel}>
              <h2 className="text-sm font-bold text-navy-900">Usuarios por rol</h2>
              <ul className="mt-3 divide-y divide-navy-50">
                {datos.usuarios_por_rol.map((fila) => (
                  <li key={fila.rol} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="inline-flex items-center gap-2 text-sm text-navy-700">
                      <span className="grid h-7 w-7 place-items-center rounded-full bg-navy-50 text-[10px] font-bold text-navy-500 ring-1 ring-navy-100">
                        {fila.rol.slice(0, 2).toUpperCase()}
                      </span>
                      {fila.rol}
                    </span>
                    <span className="rounded-full bg-navy-50 px-2.5 py-0.5 text-xs font-bold text-navy-600 ring-1 ring-navy-100">{fila.total}</span>
                  </li>
                ))}
                {datos.usuarios_por_rol.length === 0 && <li className="py-6 text-sm text-navy-400">Sin usuarios.</li>}
              </ul>
            </section>

            <section className={clasePanel}>
              <h2 className="text-sm font-bold text-navy-900">Módulos asignados a roles</h2>
              <ul className="mt-4 space-y-3">
                {datos.modulos_asignados.map((modulo) => (
                  <li key={modulo.codigo}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-medium text-navy-700">{modulo.nombre}</span>
                      <span className="ml-2 font-bold tabular-nums text-navy-900">{modulo.total}</span>
                    </div>
                    <div className="mt-1">
                      <Barra porcentaje={(modulo.total / maxModulo) * 100} color="bg-gradient-to-r from-pineapple-500 to-pineapple-300" />
                    </div>
                  </li>
                ))}
                {datos.modulos_asignados.length === 0 && <li className="text-sm text-navy-400">Sin módulos.</li>}
              </ul>
            </section>
          </div>

          <p className="flex items-center gap-2 text-xs text-navy-400">
            <Icon name="database" className="h-3.5 w-3.5" />
            Indicadores calculados en vivo desde la base de datos y limitados a tus empresas.
          </p>
        </>
      )}
    </div>
  )
}
