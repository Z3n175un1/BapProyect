import { useEffect, useState } from 'react'
import Icon, { type IconName } from '../ui/Icon'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import {
  obtenerGananciasDelMes,
  type GananciasRespuesta,
  type MovimientoGanancia,
} from '../../services/gananciasApi'

const ESTADO_PAGO: Record<string, { clase: string; texto: string; color: string }> = {
  aprobado: { clase: 'bg-emerald-50 text-emerald-600 ring-emerald-200', texto: 'aprobado', color: '#10b981' },
  pendiente: { clase: 'bg-pineapple-50 text-pineapple-700 ring-pineapple-200', texto: 'pendiente', color: '#f5b301' },
  rechazado: { clase: 'bg-red-50 text-red-500 ring-red-200', texto: 'rechazado', color: '#ef4444' },
}

const bs = (valor: number) =>
  `Bs ${valor.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const clasePanel = 'rounded-2xl bg-white p-5 shadow-sm ring-1 ring-navy-100 sm:p-6'

function Barra({ porcentaje, color }: { porcentaje: number; color: string }) {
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
        {partes.map((parte) => (
          <li key={parte.etiqueta} className="flex items-center gap-2 text-sm">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: parte.color }} />
            <span className="min-w-0 flex-1 capitalize text-navy-600">{parte.etiqueta}</span>
            <span className="font-bold tabular-nums text-navy-900">{parte.valor}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Módulo "Ganancias del mes" (ADMINISTRADOR) — pagos de suscripción REALES. */
export default function DailyEarningsModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [datos, setDatos] = useState<GananciasRespuesta | null>(null)

  useEffect(() => {
    let vigente = true
    if (!token) return
    setCargando(true)
    setError(undefined)
    obtenerGananciasDelMes(token)
      .then((respuesta) => {
        if (vigente) setDatos(respuesta)
      })
      .catch((excepcion: unknown) => {
        if (vigente) setError(excepcion instanceof Error ? excepcion.message : 'No se pudieron cargar las ganancias.')
      })
      .finally(() => {
        if (vigente) setCargando(false)
      })
    return () => {
      vigente = false
    }
  }, [token])

  const kpi = datos?.kpi
  const serie = datos?.serie ?? []
  const movimientos = datos?.movimientos ?? []

  const periodo = datos
    ? new Date(`${datos.mes}-01T12:00:00`).toLocaleDateString('es-BO', { month: 'long', year: 'numeric' })
    : ''

  const variacionMes =
    kpi && kpi.ingresos_mes_anterior > 0
      ? ((kpi.ingresos_mes - kpi.ingresos_mes_anterior) / kpi.ingresos_mes_anterior) * 100
      : null

  const paginaAnterior = datos?.mes
    ? new Date(`${datos.mes}-01T12:00:00`).toLocaleDateString('es-BO', { month: 'long' })
    : 'el mes anterior'

  const maxSerie = Math.max(1, ...serie.map((p) => p.valor))
  const promedioSerie = serie.length ? serie.reduce((s, p) => s + p.valor, 0) / serie.length : 0
  const pagosMesTotal = kpi?.pagos_mes_totales ?? 0
  const pagosAprobadosMes = movimientos.filter((m) => m.estado === 'aprobado')
  const totalAprobadoMes = pagosAprobadosMes.reduce((s, m) => s + m.monto, 0)

  const tarjetas: Array<{
    etiqueta: string
    valor: string
    detalle: string
    detalleColor: string
    icono: IconName
    acento: string
    barra: string
  }> = kpi
    ? [
        {
          etiqueta: 'Ingresos del mes',
          valor: bs(kpi.ingresos_mes),
          detalle:
            variacionMes === null
              ? 'Sin base de comparación del mes anterior'
              : `${variacionMes >= 0 ? '+' : ''}${variacionMes.toFixed(1)}% vs. ${paginaAnterior}`,
          detalleColor: variacionMes !== null && variacionMes < 0 ? 'text-red-500' : 'text-emerald-600',
          icono: 'trending-up',
          acento: 'bg-emerald-50 text-emerald-600',
          barra: 'from-emerald-400 to-emerald-600',
        },
        {
          etiqueta: 'Pagos del mes',
          valor: String(pagosMesTotal),
          detalle: `${kpi.pagos_mes_aprobados} aprobados · ${kpi.pagos_mes_pendientes} pendientes`,
          detalleColor: 'text-navy-500',
          icono: 'receipt',
          acento: 'bg-sky-50 text-sky-600',
          barra: 'from-sky-400 to-sky-600',
        },
        {
          etiqueta: 'Ticket promedio',
          valor: bs(kpi.ticket_promedio_mes),
          detalle: 'Por pago aprobado del mes',
          detalleColor: 'text-navy-500',
          icono: 'wallet',
          acento: 'bg-violet-50 text-violet-600',
          barra: 'from-violet-400 to-violet-600',
        },
        {
          etiqueta: 'Ingreso total',
          valor: bs(kpi.ingreso_total),
          detalle: `${kpi.pagos_pendientes} pago(s) por aprobar en total`,
          detalleColor: 'text-pineapple-700',
          icono: 'check-circle',
          acento: 'bg-pineapple-50 text-pineapple-600',
          barra: 'from-pineapple-400 to-pineapple-600',
        },
      ]
    : []

  const partesDonut = kpi
    ? [
        { etiqueta: 'Aprobados', valor: kpi.pagos_mes_aprobados, color: ESTADO_PAGO.aprobado.color },
        { etiqueta: 'Pendientes', valor: kpi.pagos_mes_pendientes, color: ESTADO_PAGO.pendiente.color },
        { etiqueta: 'Rechazados', valor: kpi.pagos_mes_rechazados, color: ESTADO_PAGO.rechazado.color },
      ]
    : []

  return (
    <div className="animate-blurred-fade-in space-y-6">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-950 via-navy-900 to-indigo-900 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-pineapple-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-pineapple-300 ring-1 ring-white/20">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              Administrador · Ganancias del mes
            </span>
            <h1 className="mt-3 text-2xl font-bold capitalize tracking-tight sm:text-3xl">{module.label}</h1>
            <p className="mt-1.5 flex items-center gap-1.5 text-sm capitalize text-navy-200">
              <Icon name="calendar" className="h-4 w-4 text-navy-300" />
              {periodo || 'Periodo actual'}
            </p>
            {variacionMes !== null && (
              <span
                className={`mt-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                  variacionMes >= 0 ? 'bg-emerald-400/15 text-emerald-300' : 'bg-red-400/15 text-red-300'
                }`}
              >
                <Icon name={variacionMes >= 0 ? 'trending-up' : 'trending-down'} className="h-3.5 w-3.5" />
                {Math.abs(variacionMes).toFixed(1)}% vs. {paginaAnterior}
              </span>
            )}
          </div>
          {kpi && (
            <div className="flex flex-wrap gap-3">
              <div className="rounded-2xl bg-white/10 px-5 py-3 ring-1 ring-white/15 backdrop-blur">
                <p className="text-[10px] font-bold uppercase tracking-widest text-navy-200">Ingresos del mes</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-white">{bs(kpi.ingresos_mes)}</p>
              </div>
              <div className="rounded-2xl bg-white/10 px-5 py-3 ring-1 ring-white/15 backdrop-blur">
                <p className="text-[10px] font-bold uppercase tracking-widest text-navy-200">Ticket promedio</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-pineapple-300">{bs(kpi.ticket_promedio_mes)}</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
          <Icon name="alert-triangle" className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {cargando ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-white ring-1 ring-navy-100" />
          ))}
        </div>
      ) : (
        datos &&
        kpi && (
          <>
            {/* KPIs */}
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {tarjetas.map((tarjeta, index) => (
                <article
                  key={tarjeta.etiqueta}
                  className="group animate-fade-in-up rounded-2xl bg-white p-5 shadow-sm ring-1 ring-navy-100 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:ring-pineapple-200"
                  style={{ animationDelay: `${index * 80}ms` }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-xs font-bold uppercase tracking-widest text-navy-400">{tarjeta.etiqueta}</p>
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tarjeta.acento}`}>
                      <Icon name={tarjeta.icono} className="h-5 w-5" />
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-bold tracking-tight tabular-nums text-navy-950">{tarjeta.valor}</p>
                  <p className={`mt-1.5 text-xs font-medium ${tarjeta.detalleColor}`}>{tarjeta.detalle}</p>
                  <div className="mt-3">
                    <Barra porcentaje={45 + index * 13} color={`bg-gradient-to-r ${tarjeta.barra}`} />
                  </div>
                </article>
              ))}
            </section>

            {/* Charts */}
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <section className={clasePanel}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-navy-900">Ingresos por mes</h2>
                    <p className="mt-0.5 text-xs text-navy-400">Pagos de suscripción aprobados · últimos 6 meses</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-600">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Aprobados
                  </span>
                </div>

                {serie.length === 0 ? (
                  <p className="py-14 text-center text-sm text-navy-400">Aún no hay pagos aprobados registrados.</p>
                ) : (
                  <div className="relative mt-5 h-52">
                    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                      {[0, 1, 2, 3].map((linea) => (
                        <div key={linea} className="border-t border-dashed border-navy-100" />
                      ))}
                    </div>
                    <div className="relative flex h-full items-end gap-2">
                      {serie.map((punto) => {
                        const actual = punto.mes === datos.mes
                        return (
                          <div
                            key={punto.mes}
                            className="group flex h-full flex-1 flex-col justify-end"
                            title={`${punto.etiqueta} ${punto.mes.slice(0, 4)}: ${bs(punto.valor)}`}
                          >
                            <div className="flex h-full items-end justify-center">
                              <div
                                className={`w-full max-w-[26px] rounded-t-md transition-all duration-500 group-hover:opacity-80 ${
                                  actual
                                    ? 'bg-gradient-to-t from-emerald-600 to-emerald-400'
                                    : 'bg-gradient-to-t from-pineapple-600 to-pineapple-300'
                                }`}
                                style={{ height: `${Math.max(3, (punto.valor / maxSerie) * 100)}%` }}
                              />
                            </div>
                            <span className={`mt-2 text-center text-[10px] font-medium ${actual ? 'text-emerald-600' : 'text-navy-400'}`}>
                              {punto.etiqueta}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                <div className="mt-5 grid grid-cols-2 gap-3 border-t border-navy-50 pt-4">
                  <div>
                    <p className="text-xs text-navy-400">Promedio mensual</p>
                    <p className="mt-0.5 text-lg font-bold text-emerald-600">{bs(promedioSerie)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-navy-400">Último mes con ingresos</p>
                    <p className="mt-0.5 flex items-center gap-1 text-lg font-bold text-navy-900">
                      <Icon name="trending-up" className="h-4 w-4 text-emerald-500" />
                      {serie.length ? serie[serie.length - 1].etiqueta : '—'}
                    </p>
                  </div>
                </div>
              </section>

              <section className={clasePanel}>
                <h2 className="text-sm font-bold text-navy-900">Pagos del mes</h2>
                <div className="mt-4">
                  <Donut partes={partesDonut} centro={String(pagosMesTotal)} etiqueta="pagos" />
                </div>
                <ul className="mt-4 space-y-2 border-t border-navy-50 pt-4 text-xs">
                  <li className="flex items-center justify-between">
                    <span className="text-navy-400">Precio plan mensual</span>
                    <span className="font-semibold text-navy-700">{bs(datos.precios.mensual)}</span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span className="text-navy-400">Precio plan anual</span>
                    <span className="font-semibold text-navy-700">{bs(datos.precios.anual)}</span>
                  </li>
                </ul>
              </section>
            </div>

            {/* Movimientos */}
            <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-navy-100">
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-50 p-4 sm:px-6">
                <div>
                  <h2 className="text-base font-bold text-navy-900">Movimientos de suscripciones</h2>
                  <p className="mt-0.5 text-sm text-navy-500">
                    {datos.movimientos_del_mes
                      ? `Pagos registrados en ${periodo || 'el mes actual'}`
                      : 'Últimos pagos registrados (sin movimientos este mes)'}
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-600 ring-1 ring-emerald-200">
                  {pagosAprobadosMes.length} aprobado(s) · {bs(totalAprobadoMes)}
                </span>
              </header>

              {movimientos.length === 0 ? (
                <p className="px-6 py-10 text-center text-sm text-navy-400">
                  No hay pagos de suscripción registrados en este periodo.
                </p>
              ) : (
                <div className="max-h-[430px] overflow-y-auto">
                  <table className="w-full min-w-[560px] text-left text-sm">
                    <thead className="sticky top-0 z-10 bg-navy-50/95 backdrop-blur">
                      <tr className="text-[11px] uppercase tracking-wider text-navy-400">
                        <th className="px-4 py-3 font-semibold sm:px-6">Fecha / hora</th>
                        <th className="px-4 py-3 font-semibold">Concepto</th>
                        <th className="px-4 py-3 font-semibold">Origen</th>
                        <th className="px-4 py-3 font-semibold">Estado</th>
                        <th className="px-4 py-3 text-right font-semibold sm:px-6">Monto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {movimientos.map((movimiento) => (
                        <MovimientoFila key={`${movimiento.fecha}-${movimiento.hora}-${movimiento.origen}`} fila={movimiento} />
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-navy-100 bg-navy-50/60">
                        <td colSpan={4} className="px-4 py-3 text-sm font-bold text-navy-800 sm:px-6">
                          {datos.movimientos_del_mes ? 'Ingresos aprobados del mes' : 'Total aprobado de los movimientos mostrados'}
                        </td>
                        <td className="px-4 py-3 text-right text-sm font-bold tabular-nums text-emerald-600 sm:px-6">
                          {bs(totalAprobadoMes)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </section>

            <p className="flex items-center gap-2 text-xs text-navy-400">
              <Icon name="database" className="h-3.5 w-3.5" />
              Ingresos calculados en vivo desde los pagos de suscripción aprobados.
            </p>
          </>
        )
      )}
    </div>
  )
}

function MovimientoFila({ fila }: { fila: MovimientoGanancia }) {
  const estado = ESTADO_PAGO[fila.estado] ?? {
    clase: 'bg-navy-50 text-navy-600 ring-navy-200',
    texto: fila.estado,
    color: '#94a3b8',
  }
  const aprobado = fila.estado === 'aprobado'
  return (
    <tr className="border-b border-navy-50 transition-colors duration-200 last:border-0 hover:bg-pineapple-50/40">
      <td className="px-4 py-3 font-mono text-xs text-navy-400 sm:px-6">
        {fila.fecha}
        <span className="ml-1 text-navy-300">· {fila.hora}</span>
      </td>
      <td className="px-4 py-3">
        <p className="font-medium text-navy-900">{fila.concepto}</p>
      </td>
      <td className="px-4 py-3 text-xs text-navy-500">{fila.origen}</td>
      <td className="px-4 py-3">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ring-1 ${estado.clase}`}>
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: estado.color }} />
          {estado.texto}
        </span>
      </td>
      <td
        className={`px-4 py-3 text-right font-semibold tabular-nums sm:px-6 ${aprobado ? 'text-emerald-600' : fila.estado === 'pendiente' ? 'text-pineapple-700' : 'text-red-500'}`}
      >
        {aprobado ? '+' : fila.estado === 'pendiente' ? '±' : '−'}
        {bs(fila.monto)}
      </td>
    </tr>
  )
}
