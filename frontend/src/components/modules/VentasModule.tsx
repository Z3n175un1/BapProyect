import { useCallback, useEffect, useState } from 'react'
import Icon from '../ui/Icon'
import FormDrawer from '../ui/FormDrawer'
import ConfirmDialog from '../ui/ConfirmDialog'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import {
  catalogosVentas,
  crearVenta,
  editarVenta,
  eliminarVenta,
  listarVentas,
  type CatalogoCxc,
  type DatosDocumento,
  type DocumentoCxc,
  type FiltrosVentas,
  type ListadoCxc,
} from '../../services/cxcApi'
import { ApiError } from '../../services/http'
import { Banner, Cargando, EstadoBadge, Kpi, Panel, Vacio, bs } from './ModulePrimitives'

const FORM_VACIO = {
  cliente_id: 0,
  codigo_movimiento: 1,
  fecha_movimiento: new Date().toISOString().slice(0, 10),
  fecha_vencimiento: '',
  numero_documento: '',
  monto: '',
  moneda_documento: 1,
}

export default function VentasModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [datos, setDatos] = useState<ListadoCxc | null>(null)
  const [catalogos, setCatalogos] = useState<CatalogoCxc | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [aviso, setAviso] = useState<string | undefined>()

  const [filtros, setFiltros] = useState<FiltrosVentas>({})
  const [busqueda, setBusqueda] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [estado, setEstado] = useState<FiltrosVentas['estado']>('')

  const [modal, setModal] = useState(false)
  const [editando, setEditando] = useState<DocumentoCxc | null>(null)
  const [form, setForm] = useState(FORM_VACIO)
  const [guardando, setGuardando] = useState(false)
  const [baja, setBaja] = useState<DocumentoCxc | null>(null)
  const [eliminando, setEliminando] = useState(false)

  const cargar = useCallback(async () => {
    if (!token) return
    setCargando(true)
    setError(undefined)
    try {
      setDatos(await listarVentas(token, filtros))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar las ventas.')
    } finally {
      setCargando(false)
    }
  }, [token, filtros])

  useEffect(() => { void cargar() }, [cargar])

  const abrir = async (doc: DocumentoCxc | null) => {
    if (!token) return
    setError(undefined)
    setAviso(undefined)
    setEditando(doc)
    setForm(doc ? {
      cliente_id: doc.cliente_id,
      codigo_movimiento: doc.codigo_movimiento,
      fecha_movimiento: doc.fecha_movimiento,
      fecha_vencimiento: doc.fecha_vencimiento ?? '',
      numero_documento: doc.numero_documento ?? '',
      monto: String(doc.moneda_documento === 2 ? doc.monto_usd ?? '' : doc.monto_bob ?? ''),
      moneda_documento: doc.moneda_documento,
    } : FORM_VACIO)
    setModal(true)
    if (!catalogos) {
      try {
        setCatalogos(await catalogosVentas(token))
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'No se pudieron cargar los catálogos.')
        setModal(false)
      }
    }
  }

  const guardar = async () => {
    if (!token) return
    setGuardando(true)
    setError(undefined)
    try {
      const datosDoc: DatosDocumento = {
        cliente_id: form.cliente_id,
        codigo_movimiento: form.codigo_movimiento,
        fecha_movimiento: form.fecha_movimiento,
        fecha_vencimiento: form.fecha_vencimiento || null,
        numero_documento: form.numero_documento.trim() || null,
        monto_bob: form.moneda_documento === 1 ? Number(form.monto) : null,
        monto_usd: form.moneda_documento === 2 ? Number(form.monto) : null,
        moneda_documento: form.moneda_documento,
      }
      if (editando) {
        const r = await editarVenta(token, editando.id, datosDoc)
        setAviso(r.message)
      } else {
        const r = await crearVenta(token, datosDoc)
        setAviso(r.message)
      }
      setModal(false)
      await cargar()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo guardar la venta.')
    } finally {
      setGuardando(false)
    }
  }

  const confirmarBaja = async () => {
    if (!token || !baja) return
    setEliminando(true)
    try {
      setAviso(await eliminarVenta(token, baja.id))
      setBaja(null)
      await cargar()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo eliminar el documento.')
    } finally {
      setEliminando(false)
    }
  }

  const aplicar = (evento: React.FormEvent) => {
    evento.preventDefault()
    setFiltros({
      busqueda: busqueda.trim() || undefined,
      desde: desde || undefined,
      hasta: hasta || undefined,
      estado: estado || undefined,
    })
  }

  return (
    <div className="animate-blurred-fade-in space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">{module.label}</h1>
          <p className="mt-1 max-w-2xl text-sm text-navy-500">{module.description}</p>
        </div>
        <button type="button" onClick={() => void abrir(null)} className="inline-flex items-center gap-2 rounded-full bg-navy-950 px-4 py-1.5 text-xs font-semibold text-white hover:bg-navy-800">
          <Icon name="plus" className="h-3.5 w-3.5" /> Nueva venta
        </button>
      </header>

      {aviso && <Banner tipo="ok">{aviso}</Banner>}
      {error && <Banner tipo="error">{error}</Banner>}

      {datos && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi titulo="Documentos" valor={String(datos.resumen.documentos)} icono="receipt" detalle={`${datos.resumen.saldados} saldados`} />
          <Kpi titulo="Cartera BOB" valor={bs(datos.resumen.cartera_bob)} icono="wallet" detalle={`Cobrado ${bs(datos.resumen.cobrado_bob)}`} />
          <Kpi titulo="Cartera USD" valor={bs(datos.resumen.cartera_usd, 'USD')} icono="wallet" detalle={`Cobrado ${bs(datos.resumen.cobrado_usd, 'USD')}`} />
          <Kpi titulo="Vencidos" valor={String(datos.resumen.vencidos)} icono="alert-triangle" detalle={bs(datos.resumen.saldo_vencido_bob)} />
        </div>
      )}

      <Panel
        titulo="Documentos de venta"
        extra={
          <form className="flex flex-wrap items-end gap-2" onSubmit={aplicar}>
            <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="rounded-lg border border-navy-200 px-2.5 py-1.5 text-xs" aria-label="Desde" />
            <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="rounded-lg border border-navy-200 px-2.5 py-1.5 text-xs" aria-label="Hasta" />
            <select value={estado} onChange={(e) => setEstado(e.target.value as FiltrosVentas['estado'])} className="rounded-lg border border-navy-200 px-2.5 py-1.5 text-xs" aria-label="Estado">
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
        {cargando ? <Cargando /> : !datos || datos.documentos.length === 0 ? <Vacio texto="Sin documentos para los filtros seleccionados." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-260 text-left text-sm">
              <thead>
                <tr className="border-b border-navy-100 text-[11px] uppercase tracking-widest text-navy-400">
                  <th className="px-5 py-3 font-bold">Documento</th>
                  <th className="px-4 py-3 font-bold">Cliente</th>
                  <th className="px-4 py-3 font-bold">Fecha</th>
                  <th className="px-4 py-3 font-bold">Monto</th>
                  <th className="px-4 py-3 font-bold">Saldo</th>
                  <th className="px-4 py-3 font-bold">Estado</th>
                  <th className="px-5 py-3 text-right font-bold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-50">
                {datos.documentos.map((doc) => (
                  <tr key={doc.id} className="hover:bg-navy-50/50">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-navy-900">{doc.codigo} {doc.numero_documento ?? `#${doc.id}`}</p>
                      <p className="text-xs text-navy-400">{doc.codigo_descripcion}</p>
                    </td>
                    <td className="px-4 py-3 text-navy-700">{doc.razon_social}</td>
                    <td className="px-4 py-3 tabular-nums text-navy-600">{doc.fecha_movimiento}{doc.fecha_vencimiento ? ` · vence ${doc.fecha_vencimiento}` : ''}</td>
                    <td className="px-4 py-3 font-medium tabular-nums text-navy-900">{bs(doc.moneda_documento === 2 ? doc.monto_usd ?? 0 : doc.monto_bob ?? 0, doc.moneda)}</td>
                    <td className="px-4 py-3 font-semibold tabular-nums text-navy-900">{bs(doc.saldo, doc.moneda)}</td>
                    <td className="px-4 py-3">
                      <EstadoBadge estado={doc.vencido ? 'VENCIDO' : doc.estado} />
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button type="button" onClick={() => void abrir(doc)} title="Editar" className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-navy-400 hover:bg-navy-100 hover:text-navy-800"><Icon name="edit" className="h-4 w-4" /></button>
                        <button type="button" onClick={() => { setAviso(undefined); setBaja(doc) }} title="Eliminar" className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-400 hover:bg-red-50 hover:text-red-600"><Icon name="trash-2" className="h-4 w-4" /></button>
                      </div>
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
          titulo={editando ? 'Editar venta' : 'Nueva venta'}
          subtitulo="Documento de venta de la cartera."
          textoEnviar={editando ? 'Guardar cambios' : 'Registrar venta'}
          enviando={guardando}
          onClose={() => setModal(false)}
          onSubmit={(e) => { e.preventDefault(); void guardar() }}
          ancho="md"
        >
          <div className="space-y-4">
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Cliente *</span>
              <select required value={form.cliente_id} onChange={(e) => setForm((f) => ({ ...f, cliente_id: Number(e.target.value) }))} className="mt-1.5 w-full rounded-xl border border-navy-200 px-3 py-2.5 text-sm">
                <option value={0} disabled>Seleccionar…</option>
                {catalogos?.clientes.map((c) => <option key={c.id} value={c.id}>{c.razon_social}</option>)}
              </select>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Tipo *</span>
                <select value={form.codigo_movimiento} onChange={(e) => setForm((f) => ({ ...f, codigo_movimiento: Number(e.target.value) }))} className="mt-1.5 w-full rounded-xl border border-navy-200 px-3 py-2.5 text-sm">
                  {catalogos?.codigos_movimiento.map((c) => <option key={c.id} value={c.id}>{c.codigo} · {c.descripcion}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Moneda *</span>
                <select value={form.moneda_documento} onChange={(e) => setForm((f) => ({ ...f, moneda_documento: Number(e.target.value) }))} className="mt-1.5 w-full rounded-xl border border-navy-200 px-3 py-2.5 text-sm">
                  {catalogos?.monedas.map((m) => <option key={m.id} value={m.id}>{m.descripcion}</option>)}
                </select>
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Fecha *</span>
                <input type="date" required value={form.fecha_movimiento} onChange={(e) => setForm((f) => ({ ...f, fecha_movimiento: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-navy-200 px-3.5 py-2.5 text-sm" />
              </label>
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Vencimiento</span>
                <input type="date" value={form.fecha_vencimiento} onChange={(e) => setForm((f) => ({ ...f, fecha_vencimiento: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-navy-200 px-3.5 py-2.5 text-sm" />
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">N.º documento</span>
                <input maxLength={20} value={form.numero_documento} onChange={(e) => setForm((f) => ({ ...f, numero_documento: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-navy-200 px-3.5 py-2.5 text-sm" placeholder="F-0001" />
              </label>
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Monto *</span>
                <input type="number" min="0.01" step="0.01" required value={form.monto} onChange={(e) => setForm((f) => ({ ...f, monto: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-navy-200 px-3.5 py-2.5 text-sm" placeholder="0.00" />
              </label>
            </div>
          </div>
        </FormDrawer>
      )}

      {baja && (
        <ConfirmDialog titulo="Eliminar documento" subtitulo="Sólo se puede eliminar si no tiene cobros." textoConfirmar="Eliminar" procesando={eliminando} onClose={() => setBaja(null)} onConfirm={confirmarBaja}>
          <p className="text-sm text-navy-700">¿Eliminar <strong>{baja.codigo} {baja.numero_documento ?? `#${baja.id}`}</strong> de {baja.razon_social}?</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
