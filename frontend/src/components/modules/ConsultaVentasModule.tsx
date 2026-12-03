import { useCallback, useEffect, useState } from 'react'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import { consultarVentas, type FiltrosVentas, type ListadoCxc } from '../../services/cxcApi'
import { ApiError } from '../../services/http'
import { Banner, Cargando, EstadoBadge, Kpi, Panel, Vacio, bs } from './ModulePrimitives'

export default function ConsultaVentasModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [datos, setDatos] = useState<ListadoCxc | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [filtros, setFiltros] = useState<FiltrosVentas>({})
  const [busqueda, setBusqueda] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [estado, setEstado] = useState<FiltrosVentas['estado']>('')

  const cargar = useCallback(async () => {
    if (!token) return
    setCargando(true)
    setError(undefined)
    try {
      setDatos(await consultarVentas(token, filtros))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron consultar las ventas.')
    } finally {
      setCargando(false)
    }
  }, [token, filtros])

  useEffect(() => { void cargar() }, [cargar])

  return (
    <div className="animate-blurred-fade-in space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">{module.label}</h1>
        <p className="mt-1 max-w-2xl text-sm text-navy-500">{module.description}</p>
      </header>
      {error && <Banner tipo="error">{error}</Banner>}

      {datos && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi titulo="Documentos" valor={String(datos.resumen.documentos)} icono="receipt" detalle={`${datos.resumen.saldados} saldados`} />
          <Kpi titulo="Cartera BOB" valor={bs(datos.resumen.cartera_bob)} icono="wallet" detalle={`Cobrado ${bs(datos.resumen.cobrado_bob)}`} />
          <Kpi titulo="Cartera USD" valor={bs(datos.resumen.cartera_usd, 'USD')} icono="wallet" />
          <Kpi titulo="Vencidos" valor={String(datos.resumen.vencidos)} icono="alert-triangle" detalle={bs(datos.resumen.saldo_vencido_bob)} />
        </div>
      )}

      <Panel
        titulo="Ventas registradas"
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
            <select value={estado} onChange={(e) => setEstado(e.target.value as FiltrosVentas['estado'])} className="rounded-lg border border-navy-200 px-2.5 py-1.5 text-xs">
              <option value="">Todos</option>
              <option value="PENDIENTE">Pendiente</option>
              <option value="PARCIAL">Parcial</option>
              <option value="SALDADO">Saldado</option>
              <option value="VENCIDO">Vencido</option>
            </select>
            <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Cliente o documento" className="w-44 rounded-lg border border-navy-200 px-3 py-1.5 text-xs" />
            <button type="submit" className="rounded-lg bg-navy-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800">Filtrar</button>
          </form>
        }
      >
        {cargando ? <Cargando /> : !datos || datos.documentos.length === 0 ? <Vacio texto="Sin ventas para los filtros seleccionados." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-240 text-left text-sm">
              <thead>
                <tr className="border-b border-navy-100 text-[11px] uppercase tracking-widest text-navy-400">
                  <th className="px-5 py-3 font-bold">Documento</th>
                  <th className="px-4 py-3 font-bold">Cliente</th>
                  <th className="px-4 py-3 font-bold">Fecha</th>
                  <th className="px-4 py-3 font-bold">Monto</th>
                  <th className="px-4 py-3 font-bold">Saldo</th>
                  <th className="px-5 py-3 font-bold">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-50">
                {datos.documentos.map((doc) => (
                  <tr key={doc.id} className="hover:bg-navy-50/50">
                    <td className="px-5 py-3 font-semibold text-navy-900">{doc.codigo} {doc.numero_documento ?? `#${doc.id}`}</td>
                    <td className="px-4 py-3 text-navy-700">{doc.razon_social}</td>
                    <td className="px-4 py-3 tabular-nums text-navy-600">{doc.fecha_movimiento}</td>
                    <td className="px-4 py-3 tabular-nums text-navy-900">{bs(doc.moneda_documento === 2 ? doc.monto_usd ?? 0 : doc.monto_bob ?? 0, doc.moneda)}</td>
                    <td className="px-4 py-3 font-semibold tabular-nums text-navy-900">{bs(doc.saldo, doc.moneda)}</td>
                    <td className="px-5 py-3"><EstadoBadge estado={doc.vencido ? 'VENCIDO' : doc.estado} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  )
}
