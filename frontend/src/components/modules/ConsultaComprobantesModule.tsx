import { useCallback, useEffect, useState } from 'react'
import Icon from '../ui/Icon'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import {
  consultarComprobantes,
  detalleComprobanteConsulta,
  type DetalleComprobanteConsulta,
  type FiltrosComprobantes,
  type ListadoComprobantesConsulta,
} from '../../services/consultasApi'
import { ApiError } from '../../services/http'
import { Banner, Cargando, EstadoBadge, Kpi, Panel, Vacio, bs } from './ModulePrimitives'

export default function ConsultaComprobantesModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [datos, setDatos] = useState<ListadoComprobantesConsulta | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [filtros, setFiltros] = useState<FiltrosComprobantes>({})
  const [busqueda, setBusqueda] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [estado, setEstado] = useState('')

  const [abierto, setAbierto] = useState<number | null>(null)
  const [detalle, setDetalle] = useState<DetalleComprobanteConsulta | null>(null)
  const [cargandoDetalle, setCargandoDetalle] = useState(false)

  const cargar = useCallback(async () => {
    if (!token) return
    setCargando(true)
    setError(undefined)
    setDetalle(null)
    setAbierto(null)
    try {
      setDatos(await consultarComprobantes(token, filtros))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron consultar los comprobantes.')
    } finally {
      setCargando(false)
    }
  }, [token, filtros])

  useEffect(() => { void cargar() }, [cargar])

  const verDetalle = async (id: number) => {
    if (!token) return
    if (abierto === id) { setAbierto(null); setDetalle(null); return }
    setAbierto(id)
    setCargandoDetalle(true)
    try {
      setDetalle(await detalleComprobanteConsulta(token, id))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cargar el detalle.')
      setAbierto(null)
    } finally {
      setCargandoDetalle(false)
    }
  }

  const total = Object.values(datos?.resumen ?? {}).reduce((a, b) => a + b, 0)

  return (
    <div className="animate-blurred-fade-in space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">{module.label}</h1>
        <p className="mt-1 max-w-2xl text-sm text-navy-500">{module.description}</p>
      </header>
      {error && <Banner tipo="error">{error}</Banner>}

      {datos && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi titulo="Comprobantes" valor={String(total)} icono="receipt" />
          {Object.entries(datos.resumen).map(([estadoClave, valor]) => (
            <Kpi key={estadoClave} titulo={estadoClave.toLowerCase()} valor={String(valor)} icono="file-text" />
          ))}
        </div>
      )}

      <Panel
        titulo="Comprobantes contables"
        extra={
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              setFiltros({ busqueda: busqueda.trim() || undefined, desde: desde || undefined, hasta: hasta || undefined, estado: estado || undefined })
            }}
          >
            <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="rounded-lg border border-navy-200 px-2.5 py-1.5 text-xs" aria-label="Desde" />
            <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="rounded-lg border border-navy-200 px-2.5 py-1.5 text-xs" aria-label="Hasta" />
            <select value={estado} onChange={(e) => setEstado(e.target.value)} className="rounded-lg border border-navy-200 px-2.5 py-1.5 text-xs">
              <option value="">Todos</option>
              <option value="BORRADOR">Borrador</option>
              <option value="CONTABILIZADO">Contabilizado</option>
              <option value="ANULADO">Anulado</option>
            </select>
            <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Número, glosa o tipo" className="w-48 rounded-lg border border-navy-200 px-3 py-1.5 text-xs" />
            <button type="submit" className="rounded-lg bg-navy-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800">Filtrar</button>
          </form>
        }
      >
        {cargando ? <Cargando /> : !datos || datos.comprobantes.length === 0 ? <Vacio texto="Sin comprobantes para los filtros seleccionados." /> : (
          <ul className="divide-y divide-navy-50">
            {datos.comprobantes.map((comp) => (
              <li key={comp.id}>
                <button
                  type="button"
                  onClick={() => void verDetalle(comp.id)}
                  className="flex w-full flex-wrap items-center gap-3 px-5 py-3 text-left hover:bg-navy-50/60"
                >
                  <Icon name={abierto === comp.id ? 'chevron-down' : 'chevron-down'} className={`h-4 w-4 shrink-0 text-navy-400 transition-transform ${abierto === comp.id ? 'rotate-180' : ''}`} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-navy-900">{comp.tipo_codigo} · {comp.numero}</p>
                    <p className="truncate text-xs text-navy-500">{comp.glosa}</p>
                  </div>
                  <div className="text-xs text-navy-500">
                    <p className="tabular-nums">{comp.fecha}</p>
                    <p>{comp.periodo ?? 'Sin periodo'}{comp.usuario ? ` · ${comp.usuario}` : ''}</p>
                  </div>
                  <EstadoBadge estado={comp.estado} />
                </button>
                {abierto === comp.id && (
                  <div className="bg-navy-50/40 px-5 py-4">
                    {cargandoDetalle ? (
                      <Cargando texto="Cargando asiento…" />
                    ) : detalle ? (
                      <>
                        <table className="w-full text-left text-sm">
                          <thead>
                            <tr className="text-[11px] uppercase tracking-widest text-navy-400">
                              <th className="py-2 pr-3 font-bold">Cuenta</th>
                              <th className="py-2 pr-3 font-bold">Descripción</th>
                              <th className="py-2 pr-3 text-right font-bold">Debe</th>
                              <th className="py-2 text-right font-bold">Haber</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-navy-100">
                            {detalle.lineas.map((linea) => (
                              <tr key={linea.linea}>
                                <td className="py-1.5 pr-3 text-navy-800">{linea.cuenta_codigo} · {linea.cuenta_nombre}</td>
                                <td className="py-1.5 pr-3 text-navy-500">{linea.descripcion}</td>
                                <td className="py-1.5 pr-3 text-right tabular-nums text-navy-800">{linea.debe ? bs(linea.debe) : '—'}</td>
                                <td className="py-1.5 text-right tabular-nums text-navy-800">{linea.haber ? bs(linea.haber) : '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="border-t border-navy-200 font-bold text-navy-900">
                              <td className="py-2" colSpan={2}>Totales</td>
                              <td className="py-2 pr-3 text-right tabular-nums">{bs(detalle.totales.debe)}</td>
                              <td className="py-2 text-right tabular-nums">{bs(detalle.totales.haber)}</td>
                            </tr>
                          </tfoot>
                        </table>
                        {comp.motivo_anulacion && (
                          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">Motivo de anulación: {comp.motivo_anulacion}</p>
                        )}
                      </>
                    ) : null}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}
