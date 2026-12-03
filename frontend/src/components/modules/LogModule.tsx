import { useCallback, useEffect, useState, type FormEvent } from 'react'
import Icon, { type IconName } from '../ui/Icon'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import { listarLog, type EventoLog, type ListadoLog } from '../../services/logApi'
import { apiDescarga, ApiError } from '../../services/http'

const SEVERIDAD: Record<string, { etiqueta: string; clase: string; punto: string; icono: IconName }> = {
  INFO: { etiqueta: 'Info', clase: 'bg-sky-50 text-sky-700 ring-sky-200', punto: 'bg-sky-400', icono: 'clipboard' },
  ADVERTENCIA: {
    etiqueta: 'Advertencia',
    clase: 'bg-pineapple-50 text-pineapple-700 ring-pineapple-200',
    punto: 'bg-pineapple-400',
    icono: 'alert-triangle',
  },
  CRITICO: { etiqueta: 'Crítico', clase: 'bg-red-50 text-red-600 ring-red-200', punto: 'bg-red-500', icono: 'alert-triangle' },
}

const ORIGEN: Record<string, { etiqueta: string; clase: string }> = {
  seguridad: { etiqueta: 'Seguridad', clase: 'bg-indigo-50 text-indigo-700 ring-indigo-200' },
  empresas: { etiqueta: 'Empresas', clase: 'bg-sky-50 text-sky-700 ring-sky-200' },
  usuarios: { etiqueta: 'Usuarios', clase: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  pagos: { etiqueta: 'Pagos', clase: 'bg-pineapple-50 text-pineapple-700 ring-pineapple-200' },
  suscripciones: { etiqueta: 'Suscripciones', clase: 'bg-violet-50 text-violet-700 ring-violet-200' },
  comprobantes: { etiqueta: 'Comprobantes', clase: 'bg-cyan-50 text-cyan-700 ring-cyan-200' },
  modulos: { etiqueta: 'Módulos', clase: 'bg-teal-50 text-teal-700 ring-teal-200' },
  respaldos: { etiqueta: 'Respaldos', clase: 'bg-slate-100 text-slate-600 ring-slate-200' },
}

const claseFiltro =
  'rounded-lg border border-navy-200 bg-white px-3 py-1.5 text-sm text-navy-800 placeholder:text-navy-300 focus:border-pineapple-400 focus:outline-none focus:ring-2 focus:ring-pineapple-200'

const claseKpi = 'rounded-2xl bg-white p-4 shadow-sm ring-1 ring-navy-100'

/** Normaliza marcas de tiempo PostgreSQL (`2026-12-02 00:07:57-04`) a formato local. */
const fechaTexto = (valor: string) => {
  const normalizado = valor.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00')
  const fecha = new Date(normalizado)
  return Number.isNaN(fecha.getTime()) ? valor : fecha.toLocaleString('es-BO')
}

/** Panel REAL del módulo log: bitácora unificada de actividad del sistema. */
export default function LogModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()

  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [datos, setDatos] = useState<ListadoLog | null>(null)
  const [tipo, setTipo] = useState('')
  const [severidad, setSeveridad] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [descargandoPdf, setDescargandoPdf] = useState(false)
  const [aplicados, setAplicados] = useState({ tipo: '', severidad: '', desde: '', hasta: '', busqueda: '' })

  const descargarPdf = async () => {
    if (!token) return
    setDescargandoPdf(true)
    setError(undefined)
    try {
      const consulta = new URLSearchParams(
        Object.entries(aplicados).filter(([, valor]) => valor !== ''),
      ).toString()
      await apiDescarga(token, consulta ? `/log/pdf?${consulta}` : '/log/pdf', 'log_visualgas.pdf')
    } catch (excepcion) {
      setError(excepcion instanceof ApiError ? excepcion.message : 'No se pudo descargar el reporte.')
    } finally {
      setDescargandoPdf(false)
    }
  }

  const listar = useCallback(
    async (filtros: {
      pagina: number
      tipo: string
      severidad: string
      desde: string
      hasta: string
      busqueda: string
    }) => {
      if (!token) return
      setCargando(true)
      setError(undefined)
      setAplicados({
        tipo: filtros.tipo,
        severidad: filtros.severidad,
        desde: filtros.desde,
        hasta: filtros.hasta,
        busqueda: filtros.busqueda,
      })
      try {
        setDatos(
          await listarLog(token, {
            pagina: filtros.pagina,
            por_pagina: 25,
            tipo: filtros.tipo,
            severidad: filtros.severidad,
            desde: filtros.desde,
            hasta: filtros.hasta,
            busqueda: filtros.busqueda,
          }),
        )
      } catch (excepcion) {
        setError(excepcion instanceof Error ? excepcion.message : 'No se pudo consultar la bitácora.')
      } finally {
        setCargando(false)
      }
    },
    [token],
  )

  useEffect(() => {
    void listar({ pagina: 1, tipo: '', severidad: '', desde: '', hasta: '', busqueda: '' })
  }, [listar])

  const filtrar = (e?: FormEvent) => {
    e?.preventDefault()
    void listar({ pagina: 1, tipo, severidad, desde, hasta, busqueda })
  }

  const limpiar = () => {
    setTipo('')
    setSeveridad('')
    setDesde('')
    setHasta('')
    setBusqueda('')
    void listar({ pagina: 1, tipo: '', severidad: '', desde: '', hasta: '', busqueda: '' })
  }

  const cambiarPagina = (nueva: number) => {
    void listar({ pagina: nueva, tipo, severidad, desde, hasta, busqueda })
  }

  const resumen = datos?.resumen
  const maxDia = Math.max(1, ...(datos?.por_dia ?? []).map((d) => d.total))
  const maxOrigen = Math.max(1, ...(resumen?.por_origen ?? []).map((o) => o.total))

  return (
    <div className="animate-blurred-fade-in space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">{module.label}</h1>
          <p className="mt-1 max-w-2xl text-sm text-navy-500">{module.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void descargarPdf()}
            disabled={descargandoPdf}
            className="inline-flex items-center gap-1.5 rounded-full border border-navy-200 px-3.5 py-1.5 text-xs font-semibold text-navy-700 transition-colors hover:bg-navy-50 disabled:opacity-60"
          >
            <Icon name="download" className="h-3.5 w-3.5" />
            {descargandoPdf ? 'Generando…' : 'Descargar PDF'}
          </button>
          <span className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-navy-700 ring-1 ring-navy-100">
            <Icon name="clipboard" className="h-3.5 w-3.5 text-navy-400" />
            {datos ? `${datos.total} eventos` : 'Bitácora del sistema'}
          </span>
        </div>
      </header>

      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
          <Icon name="alert-triangle" className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {resumen && (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <article className={claseKpi}>
            <p className="text-xs font-bold uppercase tracking-widest text-navy-400">Total eventos</p>
            <p className="mt-2 text-3xl font-bold tabular-nums text-navy-950">{resumen.total}</p>
          </article>
          <article className={claseKpi}>
            <p className="text-xs font-bold uppercase tracking-widest text-navy-400">Informativos</p>
            <p className="mt-2 text-3xl font-bold tabular-nums text-sky-600">{resumen.info}</p>
          </article>
          <article className={claseKpi}>
            <p className="text-xs font-bold uppercase tracking-widest text-navy-400">Advertencias</p>
            <p className="mt-2 text-3xl font-bold tabular-nums text-pineapple-600">{resumen.advertencia}</p>
          </article>
          <article className={claseKpi}>
            <p className="text-xs font-bold uppercase tracking-widest text-navy-400">Críticos</p>
            <p className="mt-2 text-3xl font-bold tabular-nums text-red-600">{resumen.critico}</p>
          </article>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-navy-100">
          <h2 className="text-sm font-bold text-navy-900">Actividad de los últimos 14 días</h2>
          <div className="mt-4 flex h-44 items-end gap-1.5">
            {(datos?.por_dia ?? []).map((dia) => (
              <div key={dia.fecha} className="flex h-full flex-1 flex-col justify-end" title={`${dia.fecha}: ${dia.total}`}>
                <div
                  className="w-full rounded-t bg-gradient-to-t from-indigo-600 to-sky-400"
                  style={{ height: `${Math.max(3, (dia.total / maxDia) * 100)}%` }}
                />
                <span className="mt-1 text-center text-[9px] text-navy-400">{dia.fecha.slice(8)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-navy-100">
          <h2 className="text-sm font-bold text-navy-900">Actividad por módulo</h2>
          <ul className="mt-4 space-y-3">
            {(resumen?.por_origen ?? []).map((origen) => {
              const meta = ORIGEN[origen.origen] ?? { etiqueta: origen.origen, clase: '' }
              return (
                <li key={origen.origen}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-navy-700">{meta.etiqueta}</span>
                    <span className="tabular-nums text-navy-500">{origen.total}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-navy-50">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-400"
                      style={{ width: `${(origen.total / maxOrigen) * 100}%` }}
                    />
                  </div>
                </li>
              )
            })}
            {(resumen?.por_origen ?? []).length === 0 && <li className="text-sm text-navy-400">Sin actividad.</li>}
          </ul>
        </section>
      </div>

      <form onSubmit={filtrar} className="flex flex-wrap items-end gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-navy-100">
        <label className="block">
          <span className="mb-1 block text-xs font-bold uppercase tracking-widest text-navy-400">Tipo</span>
          <select value={tipo} onChange={(e) => setTipo(e.target.value)} className={claseFiltro}>
            <option value="">Todos</option>
            {(datos?.tipos ?? []).map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold uppercase tracking-widest text-navy-400">Severidad</span>
          <select value={severidad} onChange={(e) => setSeveridad(e.target.value)} className={claseFiltro}>
            <option value="">Todas</option>
            <option value="INFO">INFO</option>
            <option value="ADVERTENCIA">ADVERTENCIA</option>
            <option value="CRITICO">CRÍTICO</option>
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold uppercase tracking-widest text-navy-400">Desde</span>
          <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className={claseFiltro} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold uppercase tracking-widest text-navy-400">Hasta</span>
          <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className={claseFiltro} />
        </label>
        <label className="block min-w-52 flex-1">
          <span className="mb-1 block text-xs font-bold uppercase tracking-widest text-navy-400">Buscar</span>
          <input
            value={busqueda}
            maxLength={80}
            placeholder="Usuario, tipo o descripción"
            onChange={(e) => setBusqueda(e.target.value)}
            className={`w-full ${claseFiltro}`}
          />
        </label>
        <div className="flex gap-2">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-full bg-pineapple-400 px-4 py-2 text-xs font-bold text-navy-950 transition-colors hover:bg-pineapple-500"
          >
            <Icon name="search" className="h-3.5 w-3.5" />
            Filtrar
          </button>
          <button
            type="button"
            onClick={limpiar}
            className="rounded-full border border-navy-200 px-4 py-2 text-xs font-semibold text-navy-600 transition-colors hover:bg-navy-50"
          >
            Limpiar
          </button>
        </div>
      </form>

      <section className="rounded-2xl bg-white shadow-sm ring-1 ring-navy-100">
        <div className="p-2">
          {cargando ? (
            <div className="flex items-center justify-center gap-3 py-14 text-sm font-medium text-navy-400">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
              Cargando bitácora…
            </div>
          ) : !datos || datos.eventos.length === 0 ? (
            <p className="py-14 text-center text-sm text-navy-500">No hay eventos con esos filtros.</p>
          ) : (
            <ul className="divide-y divide-navy-50">
              {datos.eventos.map((evento: EventoLog) => {
                const sev = SEVERIDAD[evento.severidad] ?? SEVERIDAD.INFO
                const org = ORIGEN[evento.origen] ?? { etiqueta: evento.origen, clase: 'bg-navy-50 text-navy-600 ring-navy-200' }
                return (
                  <li key={evento.id} className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-navy-50/40">
                    <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ring-1 ${sev.clase}`}>
                      <Icon name={sev.icono} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-navy-700">{evento.tipo_evento}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${org.clase}`}>{org.etiqueta}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ${sev.clase}`}>
                          {sev.etiqueta}
                        </span>
                      </div>
                      <p className="text-sm text-navy-800">{evento.descripcion ?? '—'}</p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-navy-400">
                        {evento.usuario && (
                          <span className="inline-flex items-center gap-1">
                            <Icon name="user" className="h-3 w-3" />
                            {evento.usuario.nombre} · {evento.usuario.correo}
                          </span>
                        )}
                        {evento.direccion_ip && (
                          <span className="inline-flex items-center gap-1">
                            <Icon name="globe" className="h-3 w-3" />
                            {evento.direccion_ip}
                          </span>
                        )}
                        {evento.agente_usuario && (
                          <span className="inline-flex min-w-0 items-center gap-1" title={evento.agente_usuario}>
                            <Icon name="database" className="h-3 w-3 shrink-0" />
                            <span className="max-w-[220px] truncate">{evento.agente_usuario}</span>
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 text-right text-[11px] tabular-nums text-navy-400">
                      {fechaTexto(evento.creado_en)}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        {datos && datos.paginas > 1 && (
          <footer className="flex items-center justify-between border-t border-navy-100 px-5 py-3 text-xs text-navy-500">
            <span>
              Página {datos.pagina} de {datos.paginas}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={datos.pagina <= 1}
                onClick={() => cambiarPagina(datos.pagina - 1)}
                className="rounded-lg border border-navy-200 px-3 py-1.5 font-semibold text-navy-700 transition-colors hover:bg-navy-50 disabled:opacity-40"
              >
                Anterior
              </button>
              <button
                type="button"
                disabled={datos.pagina >= datos.paginas}
                onClick={() => cambiarPagina(datos.pagina + 1)}
                className="rounded-lg border border-navy-200 px-3 py-1.5 font-semibold text-navy-700 transition-colors hover:bg-navy-50 disabled:opacity-40"
              >
                Siguiente
              </button>
            </div>
          </footer>
        )}
      </section>
    </div>
  )
}
