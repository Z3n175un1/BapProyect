import { useCallback, useEffect, useState } from 'react'
import Icon from '../ui/Icon'
import FormDrawer from '../ui/FormDrawer'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import { listarCaja, registrarCaja, type ListadoCaja } from '../../services/cajaApi'
import { ApiError } from '../../services/http'
import { Banner, Cargando, Kpi, Panel, Vacio, bs } from './ModulePrimitives'

export default function CajaModule({ module, tipo }: { module: ModuleLink; tipo: 'INGRESO' | 'EGRESO' }) {
  const { token } = useAuth()
  const esIngreso = tipo === 'INGRESO'

  const [datos, setDatos] = useState<ListadoCaja | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [aviso, setAviso] = useState<string | undefined>()

  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [filtros, setFiltros] = useState<{ desde?: string; hasta?: string; busqueda?: string }>({})

  const [modal, setModal] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [form, setForm] = useState({
    fecha: new Date().toISOString().slice(0, 10),
    concepto: '',
    monto: '',
    moneda: 1,
    referencia: '',
  })

  const cargar = useCallback(async () => {
    if (!token) return
    setCargando(true)
    setError(undefined)
    try {
      setDatos(await listarCaja(token, tipo, filtros))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cargar la caja.')
    } finally {
      setCargando(false)
    }
  }, [token, tipo, filtros])

  useEffect(() => { void cargar() }, [cargar])

  const guardar = async () => {
    if (!token) return
    setGuardando(true)
    setError(undefined)
    try {
      const r = await registrarCaja(token, tipo, {
        fecha: form.fecha,
        concepto: form.concepto.trim(),
        monto: Number(form.monto),
        moneda: form.moneda,
        referencia: form.referencia.trim() || null,
      })
      setAviso(r.message)
      setModal(false)
      setForm({ fecha: new Date().toISOString().slice(0, 10), concepto: '', monto: '', moneda: 1, referencia: '' })
      await cargar()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo registrar el movimiento.')
    } finally {
      setGuardando(false)
    }
  }

  const aplicar = (evento: React.FormEvent) => {
    evento.preventDefault()
    setFiltros({ desde: desde || undefined, hasta: hasta || undefined, busqueda: busqueda.trim() || undefined })
  }

  return (
    <div className="animate-blurred-fade-in space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">{module.label}</h1>
          <p className="mt-1 max-w-2xl text-sm text-navy-500">{module.description}</p>
        </div>
        <button
          type="button"
          onClick={() => { setAviso(undefined); setModal(true) }}
          className="inline-flex items-center gap-2 rounded-full bg-navy-950 px-4 py-1.5 text-xs font-semibold text-white hover:bg-navy-800"
        >
          <Icon name="plus" className="h-3.5 w-3.5" />
          {esIngreso ? 'Nuevo ingreso' : 'Nuevo egreso'}
        </button>
      </header>

      {aviso && <Banner tipo="ok">{aviso}</Banner>}
      {error && <Banner tipo="error">{error}</Banner>}

      {datos && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi titulo="Saldo caja BOB" valor={bs(datos.saldo.saldo_bob)} icono="wallet" detalle={`Ingresos ${bs(datos.saldo.ingresos_bob)} · Egresos ${bs(datos.saldo.egresos_bob)}`} />
          <Kpi titulo="Saldo caja USD" valor={bs(datos.saldo.saldo_usd, 'USD')} icono="wallet" detalle={`Ingresos ${bs(datos.saldo.ingresos_usd, 'USD')} · Egresos ${bs(datos.saldo.egresos_usd, 'USD')}`} />
          <Kpi titulo={esIngreso ? 'Ingresos filtrados' : 'Egresos filtrados'} valor={bs(datos.filtrado.total_bob)} icono={esIngreso ? 'trending-up' : 'trending-down'} detalle={`${datos.filtrado.total_usd.toLocaleString('es-BO', { minimumFractionDigits: 2 })} USD`} />
          <Kpi titulo="Movimientos" valor={String(datos.total)} icono="receipt" detalle="Máximo 300 por consulta" />
        </div>
      )}

      <Panel
        titulo={esIngreso ? 'Historial de ingresos' : 'Historial de egresos'}
        extra={
          <form className="flex flex-wrap items-end gap-2" onSubmit={aplicar}>
            <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="rounded-lg border border-navy-200 px-2.5 py-1.5 text-xs" aria-label="Desde" />
            <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="rounded-lg border border-navy-200 px-2.5 py-1.5 text-xs" aria-label="Hasta" />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Concepto o referencia"
              className="w-52 rounded-lg border border-navy-200 px-3 py-1.5 text-xs"
            />
            <button type="submit" className="rounded-lg bg-navy-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800">Filtrar</button>
          </form>
        }
      >
        {cargando ? (
          <Cargando />
        ) : !datos || datos.movimientos.length === 0 ? (
          <Vacio texto="Aún no hay movimientos registrados." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-200 text-left text-sm">
              <thead>
                <tr className="border-b border-navy-100 text-[11px] uppercase tracking-widest text-navy-400">
                  <th className="px-5 py-3 font-bold">Fecha</th>
                  <th className="px-4 py-3 font-bold">Concepto</th>
                  <th className="px-4 py-3 font-bold">Referencia</th>
                  <th className="px-4 py-3 font-bold">Registró</th>
                  <th className="px-5 py-3 text-right font-bold">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-50">
                {datos.movimientos.map((mov) => (
                  <tr key={mov.id} className="hover:bg-navy-50/50">
                    <td className="px-5 py-3 tabular-nums text-navy-700">{mov.fecha}</td>
                    <td className="px-4 py-3 font-medium text-navy-900">{mov.concepto}</td>
                    <td className="px-4 py-3 text-navy-500">{mov.referencia ?? '—'}</td>
                    <td className="px-4 py-3 text-navy-500">{mov.usuario ?? '—'}</td>
                    <td className={`px-5 py-3 text-right font-semibold tabular-nums ${esIngreso ? 'text-emerald-600' : 'text-red-600'}`}>
                      {esIngreso ? '+' : '−'} {bs(mov.monto, mov.moneda_descripcion)}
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
          titulo={esIngreso ? 'Nuevo ingreso' : 'Nuevo egreso'}
          subtitulo="Movimiento de caja de la empresa principal."
          textoEnviar="Registrar"
          enviando={guardando}
          onClose={() => setModal(false)}
          onSubmit={(e) => { e.preventDefault(); void guardar() }}
          ancho="md"
        >
          <div className="space-y-4">
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Fecha *</span>
              <input type="date" required value={form.fecha} onChange={(e) => setForm((f) => ({ ...f, fecha: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-navy-200 px-3.5 py-2.5 text-sm" />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Concepto *</span>
              <input required maxLength={120} value={form.concepto} onChange={(e) => setForm((f) => ({ ...f, concepto: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-navy-200 px-3.5 py-2.5 text-sm" placeholder="Ej.: Cobro de factura F-0001" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Monto *</span>
                <input type="number" min="0.01" step="0.01" required value={form.monto} onChange={(e) => setForm((f) => ({ ...f, monto: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-navy-200 px-3.5 py-2.5 text-sm" placeholder="0.00" />
              </label>
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Moneda *</span>
                <select value={form.moneda} onChange={(e) => setForm((f) => ({ ...f, moneda: Number(e.target.value) }))} className="mt-1.5 w-full rounded-xl border border-navy-200 px-3 py-2.5 text-sm">
                  <option value={1}>BOB</option>
                  <option value={2}>USD</option>
                </select>
              </label>
            </div>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Referencia</span>
              <input maxLength={40} value={form.referencia} onChange={(e) => setForm((f) => ({ ...f, referencia: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-navy-200 px-3.5 py-2.5 text-sm" placeholder="N.º de recibo o comprobante" />
            </label>
          </div>
        </FormDrawer>
      )}
    </div>
  )
}
