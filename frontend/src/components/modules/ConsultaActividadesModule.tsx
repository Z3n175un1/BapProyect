import { useCallback, useEffect, useState } from 'react'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import { listarActividades, type FiltrosActividades, type ListadoActividades } from '../../services/consultasApi'
import { ApiError } from '../../services/http'
import { Banner, Cargando, EstadoBadge, Kpi, Panel, Vacio } from './ModulePrimitives'

export default function ConsultaActividadesModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [datos, setDatos] = useState<ListadoActividades | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [filtros, setFiltros] = useState<FiltrosActividades>({})
  const [busqueda, setBusqueda] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [tipo, setTipo] = useState('')
  const [severidad, setSeveridad] = useState('')

  const cargar = useCallback(async () => {
    if (!token) return
    setCargando(true)
    setError(undefined)
    try {
      setDatos(await listarActividades(token, filtros))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron consultar las actividades.')
    } finally {
      setCargando(false)
    }
  }, [token, filtros])

  useEffect(() => { void cargar() }, [cargar])

  const aplicar = (evento: React.FormEvent, pagina = 1) => {
    evento.preventDefault()
    setFiltros({
      busqueda: busqueda.trim() || undefined,
      desde: desde || undefined,
      hasta: hasta || undefined,
      tipo: tipo || undefined,
      severidad: severidad || undefined,
      pagina,
    })
  }

  const totalPaginas = datos ? Math.max(1, Math.ceil(datos.total / datos.por_pagina)) : 1

  return (
    <div className="animate-blurred-fade-in space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">{module.label}</h1>
        <p className="mt-1 max-w-2xl text-sm text-navy-500">{module.description}</p>
      </header>
      {error && <Banner tipo="error">{error}</Banner>}

      {datos && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi titulo="Eventos" valor={String(datos.total)} icono="clock" />
          {Object.entries(datos.resumen).map(([clave, valor]) => (
            <Kpi key={clave} titulo={clave.toLowerCase()} valor={String(valor)} icono="shield" />
          ))}
        </div>
      )}

      <Panel
        titulo="Actividades registradas"
        extra={
          <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => aplicar(e)}>
            <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="rounded-lg border border-navy-200 px-2.5 py-1.5 text-xs" aria-label="Desde" />
            <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="rounded-lg border border-navy-200 px-2.5 py-1.5 text-xs" aria-label="Hasta" />
            <input value={tipo} onChange={(e) => setTipo(e.target.value)} placeholder="Tipo de evento" className="w-36 rounded-lg border border-navy-200 px-3 py-1.5 text-xs" />
            <select value={severidad} onChange={(e) => setSeveridad(e.target.value)} className="rounded-lg border border-navy-200 px-2.5 py-1.5 text-xs">
              <option value="">Severidad</option>
              <option value="INFO">INFO</option>
              <option value="ADVERTENCIA">ADVERTENCIA</option>
              <option value="CRITICO">CRITICO</option>
            </select>
            <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Descripción o usuario" className="w-44 rounded-lg border border-navy-200 px-3 py-1.5 text-xs" />
            <button type="submit" className="rounded-lg bg-navy-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800">Filtrar</button>
          </form>
        }
      >
        {cargando ? <Cargando /> : !datos || datos.actividades.length === 0 ? <Vacio texto="Sin actividades para los filtros seleccionados." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-240 text-left text-sm">
              <thead>
                <tr className="border-b border-navy-100 text-[11px] uppercase tracking-widest text-navy-400">
                  <th className="px-5 py-3 font-bold">Fecha</th>
                  <th className="px-4 py-3 font-bold">Tipo</th>
                  <th className="px-4 py-3 font-bold">Descripción</th>
                  <th className="px-4 py-3 font-bold">Usuario</th>
                  <th className="px-4 py-3 font-bold">IP</th>
                  <th className="px-5 py-3 font-bold">Severidad</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-50">
                {datos.actividades.map((act) => (
                  <tr key={act.id} className="hover:bg-navy-50/50">
                    <td className="px-5 py-3 tabular-nums text-navy-600">{new Date(act.fecha).toLocaleString('es-BO')}</td>
                    <td className="px-4 py-3 font-medium text-navy-800">{act.tipo}</td>
                    <td className="max-w-md truncate px-4 py-3 text-navy-600" title={act.descripcion}>{act.descripcion || '—'}</td>
                    <td className="px-4 py-3 text-navy-600">{act.usuario ?? act.correo ?? '—'}</td>
                    <td className="px-4 py-3 tabular-nums text-navy-500">{act.ip ?? '—'}</td>
                    <td className="px-5 py-3"><EstadoBadge estado={act.severidad} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {datos && datos.total > datos.por_pagina && (
          <div className="flex items-center justify-between border-t border-navy-100 px-5 py-3 text-xs text-navy-500">
            <span>Página {datos.pagina} de {totalPaginas} · {datos.total} eventos</span>
            <div className="flex gap-2">
              <button type="button" disabled={datos.pagina <= 1 || cargando} onClick={(e) => aplicar(e as unknown as React.FormEvent, datos.pagina - 1)} className="rounded-lg border border-navy-200 px-3 py-1.5 font-semibold disabled:opacity-40">Anterior</button>
              <button type="button" disabled={datos.pagina >= totalPaginas || cargando} onClick={(e) => aplicar(e as unknown as React.FormEvent, datos.pagina + 1)} className="rounded-lg border border-navy-200 px-3 py-1.5 font-semibold disabled:opacity-40">Siguiente</button>
            </div>
          </div>
        )}
      </Panel>
    </div>
  )
}
