import { useEffect, useState, type ReactNode } from 'react'
import Icon, { type IconName } from '../ui/Icon'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import { listarReportes, type ReportePlataforma } from '../../services/reportesApi'
import { apiDescarga, ApiError } from '../../services/http'

const ESTADO_CLASE: Record<string, string> = {
  activa: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  pagada: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  aprobado: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  pendiente: 'bg-pineapple-50 text-pineapple-700 ring-1 ring-pineapple-200',
  pendiente_pago: 'bg-pineapple-50 text-pineapple-700 ring-1 ring-pineapple-200',
  prorroga: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
  en_prorroga: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
  rechazado: 'bg-red-50 text-red-600 ring-1 ring-red-200',
  rechazada: 'bg-red-50 text-red-600 ring-1 ring-red-200',
  vencida: 'bg-red-50 text-red-600 ring-1 ring-red-200',
  cancelada: 'bg-navy-50 text-navy-500 ring-1 ring-navy-200',
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

const etiquetaMes = (mes: string) => {
  const [anio, numero] = mes.split('-')
  return `${MESES[Number(numero) - 1] ?? numero} ${anio.slice(2)}`
}

const bs = (n: number) =>
  `Bs. ${n.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const chipEstado = (estado: string | null) => {
  if (!estado) return <span className="text-xs text-navy-300">Sin suscripción</span>
  const clase = ESTADO_CLASE[estado.toLowerCase()] ?? 'bg-navy-50 text-navy-600 ring-1 ring-navy-200'
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${clase}`}>{estado}</span>
}

const claseKpi = 'rounded-2xl bg-white p-5 shadow-sm ring-1 ring-navy-100 animate-blurred-fade-in'
const clasePanel = 'rounded-2xl bg-white p-5 shadow-sm ring-1 ring-navy-100'

function Kpi({
  titulo,
  valor,
  detalle,
  icono,
  acento,
}: {
  titulo: string
  valor: string
  detalle?: ReactNode
  icono: IconName
  acento: string
}) {
  return (
    <article className={claseKpi}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-widest text-navy-400">{titulo}</p>
        <span className={`grid h-9 w-9 place-items-center rounded-xl ${acento}`}>
          <Icon name={icono} className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2 text-3xl font-bold tabular-nums text-navy-950">{valor}</p>
      {detalle && <div className="mt-1 text-xs text-navy-500">{detalle}</div>}
    </article>
  )
}

/** Panel REAL del módulo reportes: salud de la plataforma SaaS. */
export default function ReportesModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()

  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [datos, setDatos] = useState<ReportePlataforma | null>(null)
  const [descargandoPdf, setDescargandoPdf] = useState(false)

  const descargarPdf = async () => {
    if (!token) return
    setDescargandoPdf(true)
    setError(undefined)
    try {
      await apiDescarga(token, '/reportes/pdf', 'reportes_visualgas.pdf')
    } catch (excepcion) {
      setError(excepcion instanceof ApiError ? excepcion.message : 'No se pudo descargar el reporte.')
    } finally {
      setDescargandoPdf(false)
    }
  }

  useEffect(() => {
    let vigente = true
    if (!token) return
    setCargando(true)
    setError(undefined)
    listarReportes(token)
      .then((resumen) => {
        if (vigente) setDatos(resumen)
      })
      .catch((excepcion: unknown) => {
        if (vigente) setError(excepcion instanceof Error ? excepcion.message : 'No se pudo generar el reporte.')
      })
      .finally(() => {
        if (vigente) setCargando(false)
      })
    return () => {
      vigente = false
    }
  }, [token])

  const maxMes = Math.max(1, ...(datos?.ingresos_mensuales ?? []).map((i) => i.total))
  const maxAltas = Math.max(1, ...(datos?.altas_mensuales ?? []).map((i) => i.total))
  const maxPagoEstado = Math.max(1, ...(datos?.pagos_por_estado ?? []).map((p) => p.total))
  const totalPlanes = Math.max(1, (datos?.por_plan ?? []).reduce((acc, p) => acc + p.suscripciones, 0))

  return (
    <div className="space-y-6 animate-blurred-fade-in">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">{module.label}</h1>
          <p className="mt-1 max-w-2xl text-sm text-navy-500">{module.description}</p>
        </div>
        <button
          type="button"
          onClick={() => void descargarPdf()}
          disabled={descargandoPdf}
          className="inline-flex items-center gap-1.5 rounded-full bg-navy-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy-800 disabled:opacity-60"
        >
          <Icon name="download" className="h-3.5 w-3.5" />
          {descargandoPdf ? 'Generando…' : 'Descargar PDF'}
        </button>
      </header>

      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
          <Icon name="alert-triangle" className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {cargando ? (
        <div className="flex items-center justify-center gap-3 py-20 text-sm font-medium text-navy-400">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
          Generando reporte…
        </div>
      ) : datos && (
        <>
          {/* KPIs principales */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi
              titulo="Empresas"
              valor={datos.resumen.empresas.toLocaleString('es-BO')}
              detalle={`${datos.resumen.empresas_nuevas_mes} nuevas este mes`}
              icono="briefcase"
              acento="bg-sky-50 text-sky-600"
            />
            <Kpi
              titulo="Ingreso total"
              valor={bs(datos.resumen.ingreso_total)}
              detalle={`${datos.resumen.pagos_aprobados} pagos aprobados`}
              icono="wallet"
              acento="bg-emerald-50 text-emerald-600"
            />
            <Kpi
              titulo="Ingreso mes actual"
              valor={bs(datos.resumen.ingreso_mes_actual)}
              detalle={
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                    datos.resumen.variacion_mes >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'
                  }`}
                >
                  <Icon
                    name={datos.resumen.variacion_mes >= 0 ? 'trending-up' : 'trending-down'}
                    className="h-3 w-3"
                  />
                  {Math.abs(datos.resumen.variacion_mes).toLocaleString('es-BO')}% vs mes anterior
                </span>
              }
              icono="trending-up"
              acento="bg-pineapple-50 text-pineapple-600"
            />
            <Kpi
              titulo="Ticket promedio"
              valor={bs(datos.resumen.ticket_promedio)}
              detalle={`${datos.resumen.tasa_aprobacion}% de pagos aprobados`}
              icono="receipt"
              acento="bg-violet-50 text-violet-600"
            />
          </section>

          {/* Sub-métricas */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { etiqueta: 'Suscripciones activas', valor: datos.resumen.suscripciones_activas, clase: 'text-emerald-600' },
              { etiqueta: 'Suscripciones pendientes', valor: datos.resumen.suscripciones_pendientes, clase: 'text-pineapple-600' },
              { etiqueta: 'En prórroga', valor: datos.resumen.suscripciones_prorroga, clase: 'text-sky-600' },
              { etiqueta: 'Pagos registrados', valor: datos.resumen.pagos_totales, clase: 'text-navy-900' },
            ].map((item) => (
              <article key={item.etiqueta} className="rounded-xl bg-white px-4 py-3 shadow-sm ring-1 ring-navy-100">
                <p className="text-[11px] font-bold uppercase tracking-widest text-navy-400">{item.etiqueta}</p>
                <p className={`mt-1 text-2xl font-bold tabular-nums ${item.clase}`}>{item.valor}</p>
              </article>
            ))}
          </section>

          {/* Series mensuales */}
          <div className="grid gap-6 xl:grid-cols-2">
            <section className={clasePanel}>
              <h2 className="text-sm font-bold text-navy-900">Ingresos mensuales (pagos aprobados)</h2>
              {datos.ingresos_mensuales.length === 0 ? (
                <p className="py-10 text-center text-sm text-navy-500">Aún no hay pagos aprobados.</p>
              ) : (
                <div className="mt-5 flex h-48 items-end gap-2">
                  {datos.ingresos_mensuales.map((mes) => (
                    <div key={mes.mes} className="flex h-full flex-1 flex-col justify-end" title={bs(mes.total)}>
                      <div
                        className="w-full rounded-t-md bg-gradient-to-t from-pineapple-500 to-pineapple-300 transition-colors hover:from-pineapple-600"
                        style={{ height: `${Math.max(4, (mes.total / maxMes) * 100)}%` }}
                      />
                      <span className="mt-1.5 text-center text-[10px] text-navy-400">{etiquetaMes(mes.mes)}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className={clasePanel}>
              <h2 className="text-sm font-bold text-navy-900">Altas de empresas por mes</h2>
              {datos.altas_mensuales.length === 0 ? (
                <p className="py-10 text-center text-sm text-navy-500">Aún no hay empresas registradas.</p>
              ) : (
                <div className="mt-5 flex h-48 items-end gap-2">
                  {datos.altas_mensuales.map((mes) => (
                    <div key={mes.mes} className="flex h-full flex-1 flex-col justify-end" title={`${mes.total} empresas`}>
                      <span className="mb-1 text-center text-[10px] font-bold tabular-nums text-navy-500">
                        {mes.total > 0 ? mes.total : ''}
                      </span>
                      <div
                        className="w-full rounded-t-md bg-gradient-to-t from-emerald-600 to-emerald-400 transition-colors hover:from-emerald-700"
                        style={{ height: `${Math.max(4, (mes.total / maxAltas) * 100)}%` }}
                      />
                      <span className="mt-1.5 text-center text-[10px] text-navy-400">{etiquetaMes(mes.mes)}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Distribuciones */}
          <div className="grid gap-6 xl:grid-cols-2">
            <section className={clasePanel}>
              <h2 className="text-sm font-bold text-navy-900">Distribución por plan</h2>
              {datos.por_plan.length === 0 ? (
                <p className="py-10 text-center text-sm text-navy-500">Aún no hay suscripciones.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {datos.por_plan.map((plan) => (
                    <li key={plan.plan_id}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-navy-800">{plan.plan}</span>
                        <span className="tabular-nums text-navy-500">
                          {plan.suscripciones} · {bs(plan.precio)}
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-navy-50">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-navy-700 to-navy-500"
                          style={{ width: `${(plan.suscripciones / totalPlanes) * 100}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={clasePanel}>
              <h2 className="text-sm font-bold text-navy-900">Pagos por estado</h2>
              {datos.pagos_por_estado.length === 0 ? (
                <p className="py-10 text-center text-sm text-navy-500">Aún no hay pagos.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {datos.pagos_por_estado.map((pago) => (
                    <li key={pago.estado}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="inline-flex items-center gap-2">
                          {chipEstado(pago.estado)}
                          <span className="tabular-nums text-navy-500">{pago.total} pagos</span>
                        </span>
                        <span className="font-semibold tabular-nums text-navy-800">{bs(pago.monto)}</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-navy-50">
                        <div
                          className={`h-full rounded-full ${
                            pago.estado.toLowerCase() === 'aprobado'
                              ? 'bg-emerald-500'
                              : pago.estado.toLowerCase() === 'rechazado'
                                ? 'bg-red-400'
                                : 'bg-pineapple-400'
                          }`}
                          style={{ width: `${(pago.total / maxPagoEstado) * 100}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Top empresas + últimos pagos */}
          <div className="grid gap-6 xl:grid-cols-2">
            <section className={clasePanel}>
              <h2 className="text-sm font-bold text-navy-900">Empresas con mayores ingresos</h2>
              {datos.top_empresas.length === 0 ? (
                <p className="py-10 text-center text-sm text-navy-500">Aún no hay pagos aprobados.</p>
              ) : (
                <ul className="mt-3 divide-y divide-navy-50">
                  {datos.top_empresas.map((empresa, indice) => (
                    <li key={empresa.empresa} className="flex items-center gap-3 py-2.5">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy-950 text-[11px] font-bold text-white">
                        {indice + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-navy-800">{empresa.empresa}</span>
                      <span className="text-xs text-navy-400">{empresa.pagos} pagos</span>
                      <span className="text-sm font-bold tabular-nums text-navy-900">{bs(empresa.total)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={clasePanel}>
              <h2 className="text-sm font-bold text-navy-900">Últimos pagos registrados</h2>
              {datos.ultimos_pagos.length === 0 ? (
                <p className="py-10 text-center text-sm text-navy-500">Aún no hay pagos.</p>
              ) : (
                <ul className="mt-3 divide-y divide-navy-50">
                  {datos.ultimos_pagos.map((pago) => (
                    <li key={pago.pago_id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                      <span className="min-w-36 flex-1 truncate text-sm font-semibold text-navy-800">{pago.empresa}</span>
                      <span className="text-xs text-navy-400">{pago.plan}</span>
                      <span className="text-sm font-bold tabular-nums text-navy-900">
                        {pago.monto.toLocaleString('es-BO')} {pago.moneda}
                      </span>
                      {chipEstado(pago.estado)}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Empresas registradas */}
          <section className={clasePanel}>
            <h2 className="text-sm font-bold text-navy-900">Empresas registradas</h2>
            {datos.empresas.length === 0 ? (
              <p className="py-10 text-center text-sm text-navy-500">Aún no hay empresas.</p>
            ) : (
              <ul className="mt-3 divide-y divide-navy-50">
                {datos.empresas.map((empresa) => (
                  <li key={empresa.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-navy-50 text-navy-400 ring-1 ring-navy-100">
                      <Icon name="users" className="h-4 w-4" />
                    </span>
                    <span className="min-w-36 flex-1 truncate text-sm font-semibold text-navy-800">{empresa.razon_social}</span>
                    <span className="text-xs text-navy-400">{empresa.plan ?? '—'}</span>
                    <span className="text-xs tabular-nums text-navy-400">{empresa.nit}</span>
                    {chipEstado(empresa.suscripcion_estado)}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}
