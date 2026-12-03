import { useCallback, useEffect, useState } from 'react'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import { consultarCobros, type FiltrosCobros, type ListadoCobrosConsulta } from '../../services/consultasApi'
import { ApiError } from '../../services/http'
import { Banner, Cargando, Kpi, Panel, Vacio, bs } from './ModulePrimitives'

export default function ConsultaCobrosModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [datos, setDatos] = useState<ListadoCobrosConsulta | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [filtros, setFiltros] = useState<FiltrosCobros>({})
  const [busqueda, setBusqueda] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')

  const cargar = useCallback(async () => {
    if (!token) return
    setCargando(true)
    setError(undefined)
    try {
      setDatos(await consultarCobros(token, filtros))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron consultar los cobros.')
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
        <div className="grid gap-4 sm:grid-cols-3">
          <Kpi titulo="Cobros" valor={String(datos.resumen.cantidad)} icono="wallet" />
          <Kpi titulo="Cobrado BOB" valor={bs(datos.resumen.total_bob)} icono="trending-up" />
          <Kpi titulo="Cobrado USD" valor={bs(datos.resumen.total_usd, 'USD')} icono="trending-up" />
        </div>
      )}

      <Panel
        titulo="Cobros registrados"
        extra={
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              setFiltros({ busqueda: busqueda.trim() || undefined, desde: desde || undefined, hasta: hasta || undefined })
            }}
          >
            <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="rounded-lg border border-navy-200 px-2.5 py-1.5 text-xs" aria-label="Desde" />
            <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="rounded-lg border border-navy-200 px-2.5 py-1.5 text-xs" aria-label="Hasta" />
            <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Cliente, documento o recibo" className="w-56 rounded-lg border border-navy-200 px-3 py-1.5 text-xs" />
            <button type="submit" className="rounded-lg bg-navy-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800">Filtrar</button>
          </form>
        }
      >
        {cargando ? <Cargando /> : !datos || datos.cobros.length === 0 ? <Vacio texto="Sin cobros para los filtros seleccionados." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-220 text-left text-sm">
              <thead>
                <tr className="border-b border-navy-100 text-[11px] uppercase tracking-widest text-navy-400">
                  <th className="px-5 py-3 font-bold">Fecha</th>
                  <th className="px-4 py-3 font-bold">Cliente</th>
                  <th className="px-4 py-3 font-bold">Documento</th>
                  <th className="px-4 py-3 font-bold">N.º pago</th>
                  <th className="px-5 py-3 text-right font-bold">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-50">
                {datos.cobros.map((cobro) => (
                  <tr key={cobro.id} className="hover:bg-navy-50/50">
                    <td className="px-5 py-3 tabular-nums text-navy-700">{cobro.fecha}</td>
                    <td className="px-4 py-3 font-medium text-navy-900">{cobro.razon_social}</td>
                    <td className="px-4 py-3 text-navy-600">{cobro.numero_documento ?? `#${cobro.documento_id}`}</td>
                    <td className="px-4 py-3 text-navy-500">{cobro.numero_documento_pago ?? '—'}</td>
                    <td className="px-5 py-3 text-right font-semibold tabular-nums text-emerald-600">
                      {cobro.monto_bob !== null ? bs(cobro.monto_bob) : bs(cobro.monto_usd ?? 0, 'USD')}
                    </td>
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
