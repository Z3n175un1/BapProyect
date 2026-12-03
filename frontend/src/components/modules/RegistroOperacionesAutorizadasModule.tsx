import { useCallback, useEffect, useState } from 'react'
import Icon from '../ui/Icon'
import FormDrawer from '../ui/FormDrawer'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import {
  listarOperaciones,
  registrarOperacion,
  type ListadoOperaciones,
} from '../../services/consultasApi'
import { ApiError } from '../../services/http'
import { Banner, Cargando, Kpi, Panel, Vacio, bs } from './ModulePrimitives'

const FORM_VACIO = {
  fecha: new Date().toISOString().slice(0, 10),
  tipo_operacion: '',
  referencia: '',
  descripcion: '',
  monto: '',
  moneda: 1,
  autorizado_por: '',
}

export default function RegistroOperacionesAutorizadasModule({ module }: { module: ModuleLink }) {
  const { token, user } = useAuth()
  const [datos, setDatos] = useState<ListadoOperaciones | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [aviso, setAviso] = useState<string | undefined>()
  const [filtros, setFiltros] = useState<{ desde?: string; hasta?: string; busqueda?: string }>({})
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [busqueda, setBusqueda] = useState('')

  const [modal, setModal] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [form, setForm] = useState({ ...FORM_VACIO, autorizado_por: user?.name ?? '' })

  const cargar = useCallback(async () => {
    if (!token) return
    setCargando(true)
    setError(undefined)
    try {
      setDatos(await listarOperaciones(token, filtros))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron consultar las operaciones.')
    } finally {
      setCargando(false)
    }
  }, [token, filtros])

  useEffect(() => { void cargar() }, [cargar])

  const guardar = async () => {
    if (!token) return
    setGuardando(true)
    setError(undefined)
    try {
      const r = await registrarOperacion(token, {
        fecha: form.fecha,
        tipo_operacion: form.tipo_operacion.trim(),
        referencia: form.referencia.trim() || null,
        descripcion: form.descripcion.trim(),
        monto: form.monto ? Number(form.monto) : null,
        moneda: form.monto ? form.moneda : null,
        autorizado_por: form.autorizado_por.trim(),
      })
      setAviso(r.message)
      setModal(false)
      setForm({ ...FORM_VACIO, autorizado_por: user?.name ?? '' })
      await cargar()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo registrar la operación.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="animate-blurred-fade-in space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">{module.label}</h1>
          <p className="mt-1 max-w-2xl text-sm text-navy-500">{module.description}</p>
        </div>
        <button type="button" onClick={() => { setAviso(undefined); setModal(true) }} className="inline-flex items-center gap-2 rounded-full bg-navy-950 px-4 py-1.5 text-xs font-semibold text-white hover:bg-navy-800">
          <Icon name="plus" className="h-3.5 w-3.5" /> Registrar operación
        </button>
      </header>

      {aviso && <Banner tipo="ok">{aviso}</Banner>}
      {error && <Banner tipo="error">{error}</Banner>}

      {datos && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Kpi titulo="Operaciones" valor={String(datos.total)} icono="shield" />
          <Kpi titulo="Total BOB" valor={bs(datos.resumen.total_bob)} icono="wallet" />
          <Kpi titulo="Total USD" valor={bs(datos.resumen.total_usd, 'USD')} icono="wallet" />
        </div>
      )}

      <Panel
        titulo="Operaciones autorizadas"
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
            <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Tipo, referencia o responsable" className="w-56 rounded-lg border border-navy-200 px-3 py-1.5 text-xs" />
            <button type="submit" className="rounded-lg bg-navy-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800">Filtrar</button>
          </form>
        }
      >
        {cargando ? <Cargando /> : !datos || datos.operaciones.length === 0 ? <Vacio texto="Aún no hay operaciones autorizadas registradas." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-240 text-left text-sm">
              <thead>
                <tr className="border-b border-navy-100 text-[11px] uppercase tracking-widest text-navy-400">
                  <th className="px-5 py-3 font-bold">Fecha</th>
                  <th className="px-4 py-3 font-bold">Tipo</th>
                  <th className="px-4 py-3 font-bold">Descripción</th>
                  <th className="px-4 py-3 font-bold">Referencia</th>
                  <th className="px-4 py-3 font-bold">Autorizó</th>
                  <th className="px-5 py-3 text-right font-bold">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-50">
                {datos.operaciones.map((op) => (
                  <tr key={op.id} className="hover:bg-navy-50/50">
                    <td className="px-5 py-3 tabular-nums text-navy-700">{op.fecha}</td>
                    <td className="px-4 py-3 font-medium text-navy-900">{op.tipo_operacion}</td>
                    <td className="max-w-md truncate px-4 py-3 text-navy-600" title={op.descripcion}>{op.descripcion}</td>
                    <td className="px-4 py-3 text-navy-500">{op.referencia ?? '—'}</td>
                    <td className="px-4 py-3 text-navy-600">{op.autorizado_por}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-navy-800">
                      {op.monto === null ? '—' : bs(op.monto, op.moneda_descripcion ?? 'BOB')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {modal && (
        <FormDrawer
          titulo="Registrar operación autorizada"
          subtitulo="Deja constancia de quién autorizó la operación."
          textoEnviar="Registrar"
          enviando={guardando}
          onClose={() => setModal(false)}
          onSubmit={(e) => { e.preventDefault(); void guardar() }}
          ancho="md"
        >
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Fecha *</span>
                <input type="date" required value={form.fecha} onChange={(e) => setForm((f) => ({ ...f, fecha: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-navy-200 px-3.5 py-2.5 text-sm" />
              </label>
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Tipo de operación *</span>
                <input required maxLength={60} value={form.tipo_operacion} onChange={(e) => setForm((f) => ({ ...f, tipo_operacion: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-navy-200 px-3.5 py-2.5 text-sm" placeholder="Ej.: Ajuste de saldo" />
              </label>
            </div>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Descripción *</span>
              <textarea required maxLength={200} rows={3} value={form.descripcion} onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-navy-200 px-3.5 py-2.5 text-sm" />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Referencia</span>
              <input maxLength={40} value={form.referencia} onChange={(e) => setForm((f) => ({ ...f, referencia: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-navy-200 px-3.5 py-2.5 text-sm" placeholder="N.º de documento" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Monto</span>
                <input type="number" min="0.01" step="0.01" value={form.monto} onChange={(e) => setForm((f) => ({ ...f, monto: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-navy-200 px-3.5 py-2.5 text-sm" placeholder="Opcional" />
              </label>
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Moneda</span>
                <select value={form.moneda} onChange={(e) => setForm((f) => ({ ...f, moneda: Number(e.target.value) }))} className="mt-1.5 w-full rounded-xl border border-navy-200 px-3 py-2.5 text-sm">
                  <option value={1}>BOB</option>
                  <option value={2}>USD</option>
                </select>
              </label>
            </div>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Autorizado por *</span>
              <input required maxLength={120} value={form.autorizado_por} onChange={(e) => setForm((f) => ({ ...f, autorizado_por: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-navy-200 px-3.5 py-2.5 text-sm" />
            </label>
          </div>
        </FormDrawer>
      )}
    </div>
  )
}
