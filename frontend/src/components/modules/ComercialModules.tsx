import { useCallback, useEffect, useState } from 'react'
import Icon from '../ui/Icon'
import FormDrawer from '../ui/FormDrawer'
import ConfirmDialog from '../ui/ConfirmDialog'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import {
  crearCaja,
  crearCompra,
  crearCxp,
  crearMovimientoCaja,
  crearProveedor,
  desactivarCaja,
  desactivarProveedor,
  editarCaja,
  editarCompra,
  editarCxp,
  editarProveedor,
  eliminarCompra,
  eliminarCxp,
  listarCajas,
  listarCompras,
  listarCxp,
  listarMovimientosCaja,
  listarProveedores,
  registrarPagoCxp,
  type CajaBanco,
  type Compra,
  type CuentaPorPagar,
  type ListadoCajas,
  type ListadoCompras,
  type ListadoCxp,
  type ListadoMovimientosCaja,
  type ListadoProveedores,
  type Proveedor,
} from '../../services/comercialApi'
import { ApiError } from '../../services/http'
import { Banner, Cargando, EstadoBadge, Kpi, Panel, Vacio, bs, inputClase, labelClase } from './ModulePrimitives'

const hoy = () => new Date().toISOString().slice(0, 10)

function Encabezado({ module, accion }: { module: ModuleLink; accion?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">{module.label}</h1>
        <p className="mt-1 max-w-2xl text-sm text-navy-500">{module.description}</p>
      </div>
      {accion}
    </header>
  )
}

function BotonNuevo({ texto, onClick }: { texto: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-2 rounded-full bg-navy-950 px-4 py-1.5 text-xs font-semibold text-white hover:bg-navy-800">
      <Icon name="plus" className="h-3.5 w-3.5" /> {texto}
    </button>
  )
}

function Buscador({ valor, onChange, placeholder }: { valor: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <form className="flex items-end gap-2" onSubmit={(e) => e.preventDefault()}>
      <input type="search" value={valor} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-56 rounded-lg border border-navy-200 px-3 py-1.5 text-xs" />
    </form>
  )
}

/* ==================================================================== */
/* PROVEEDORES                                                          */
/* ==================================================================== */
export function ProveedoresModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [datos, setDatos] = useState<ListadoProveedores | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [aviso, setAviso] = useState<string | undefined>()
  const [busqueda, setBusqueda] = useState('')
  const [aplicada, setAplicada] = useState('')
  const [modal, setModal] = useState<'crear' | 'editar' | null>(null)
  const [editando, setEditando] = useState<Proveedor | null>(null)
  const [baja, setBaja] = useState<Proveedor | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [form, setForm] = useState({ razon_social: '', nit: '', telefono: '', email: '', direccion: '' })

  const cargar = useCallback(async () => {
    if (!token) return
    setCargando(true)
    try {
      setDatos(await listarProveedores(token, aplicada))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar los proveedores.')
    } finally {
      setCargando(false)
    }
  }, [token, aplicada])

  useEffect(() => { void cargar() }, [cargar])

  useEffect(() => { setAplicada(busqueda.trim()) }, [busqueda])

  const abrir = (p?: Proveedor) => {
    setEditando(p ?? null)
    setForm({
      razon_social: p?.razon_social ?? '',
      nit: p?.nit ?? '',
      telefono: p?.telefono ?? '',
      email: p?.email ?? '',
      direccion: p?.direccion ?? '',
    })
    setModal(p ? 'editar' : 'crear')
  }

  const guardar = async () => {
    if (!token) return
    setGuardando(true)
    setError(undefined)
    try {
      const cuerpo = {
        razon_social: form.razon_social.trim(),
        nit: form.nit.trim() || null,
        telefono: form.telefono.trim() || null,
        email: form.email.trim() || null,
        direccion: form.direccion.trim() || null,
      }
      const r = editando ? await editarProveedor(token, editando.id, cuerpo) : await crearProveedor(token, cuerpo)
      setAviso(r.message)
      setModal(null)
      await cargar()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo guardar el proveedor.')
    } finally {
      setGuardando(false)
    }
  }

  const confirmarBaja = async () => {
    if (!token || !baja) return
    setGuardando(true)
    try {
      setAviso((await desactivarProveedor(token, baja.id)).message)
      setBaja(null)
      await cargar()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo desactivar el proveedor.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="animate-blurred-fade-in space-y-6">
      <Encabezado module={module} accion={<BotonNuevo texto="Nuevo proveedor" onClick={() => abrir()} />} />
      {aviso && <Banner tipo="ok">{aviso}</Banner>}
      {error && <Banner tipo="error">{error}</Banner>}
      {datos && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Kpi titulo="Proveedores" valor={String(datos.resumen.proveedores)} icono="briefcase" />
          <Kpi titulo="Activos" valor={String(datos.resumen.activos)} icono="users" />
        </div>
      )}
      <Panel titulo="Catálogo de proveedores" extra={<Buscador valor={busqueda} onChange={setBusqueda} placeholder="Razón social, NIT o correo" />}>
        {cargando ? <Cargando /> : !datos || datos.proveedores.length === 0 ? <Vacio texto="Sin proveedores registrados." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-220 text-left text-sm">
              <thead>
                <tr className="border-b border-navy-100 text-[11px] uppercase tracking-widest text-navy-400">
                  <th className="px-5 py-3 font-bold">Proveedor</th>
                  <th className="px-4 py-3 font-bold">NIT</th>
                  <th className="px-4 py-3 font-bold">Contacto</th>
                  <th className="px-4 py-3 font-bold">Dirección</th>
                  <th className="px-4 py-3 font-bold">Estado</th>
                  <th className="px-5 py-3 text-right font-bold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-50">
                {datos.proveedores.map((p) => (
                  <tr key={p.id} className={`hover:bg-navy-50/50 ${p.activo ? '' : 'opacity-60'}`}>
                    <td className="px-5 py-3 font-semibold text-navy-900">{p.razon_social}</td>
                    <td className="px-4 py-3 font-mono text-xs text-navy-600">{p.nit ?? '—'}</td>
                    <td className="px-4 py-3 text-navy-600">
                      <p>{p.telefono ?? '—'}</p>
                      <p className="text-xs text-navy-400">{p.email ?? ''}</p>
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-navy-500" title={p.direccion ?? ''}>{p.direccion ?? '—'}</td>
                    <td className="px-4 py-3"><EstadoBadge estado={p.activo ? 'ACTIVO' : 'INACTIVO'} /></td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1">
                        <button type="button" onClick={() => abrir(p)} className="rounded-lg p-1.5 text-navy-400 hover:bg-navy-100 hover:text-navy-700" title="Editar"><Icon name="edit" className="h-4 w-4" /></button>
                        <button type="button" onClick={() => setBaja(p)} disabled={!p.activo} className="rounded-lg p-1.5 text-navy-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30" title="Desactivar"><Icon name="trash-2" className="h-4 w-4" /></button>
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
          titulo={modal === 'editar' ? 'Editar proveedor' : 'Nuevo proveedor'}
          textoEnviar={modal === 'editar' ? 'Guardar' : 'Crear'}
          enviando={guardando}
          onClose={() => setModal(null)}
          onSubmit={(e) => { e.preventDefault(); void guardar() }}
        >
          <div className="space-y-4">
            <label className="block"><span className={labelClase}>Razón social *</span>
              <input required maxLength={160} value={form.razon_social} onChange={(e) => setForm((f) => ({ ...f, razon_social: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className={labelClase}>NIT</span>
                <input maxLength={30} value={form.nit} onChange={(e) => setForm((f) => ({ ...f, nit: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
              <label className="block"><span className={labelClase}>Teléfono</span>
                <input maxLength={20} value={form.telefono} onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
            </div>
            <label className="block"><span className={labelClase}>Correo</span>
              <input type="email" maxLength={120} value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
            </label>
            <label className="block"><span className={labelClase}>Dirección</span>
              <input maxLength={255} value={form.direccion} onChange={(e) => setForm((f) => ({ ...f, direccion: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
            </label>
          </div>
        </FormDrawer>
      )}
      {baja && (
        <ConfirmDialog titulo="Desactivar proveedor" subtitulo={baja.razon_social} textoConfirmar="Desactivar" procesando={guardando} onClose={() => setBaja(null)} onConfirm={() => void confirmarBaja()}>
          <p>El proveedor quedará inactivo y no podrá seleccionarse en nuevas compras. Su historial se conserva.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}

/* ==================================================================== */
/* COMPRAS                                                              */
/* ==================================================================== */
const COMPRA_VACIA = { proveedor_id: '', fecha: hoy(), numero_documento: '', tipo: 'COMPRA', monto_bob: '', monto_usd: '', moneda: 1, estado: 'PENDIENTE', observaciones: '' }

export function ComprasModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [datos, setDatos] = useState<ListadoCompras | null>(null)
  const [proveedores, setProveedores] = useState<Proveedor[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [aviso, setAviso] = useState<string | undefined>()
  const [busqueda, setBusqueda] = useState('')
  const [aplicada, setAplicada] = useState('')
  const [modal, setModal] = useState<'crear' | 'editar' | null>(null)
  const [editando, setEditando] = useState<Compra | null>(null)
  const [baja, setBaja] = useState<Compra | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [form, setForm] = useState(COMPRA_VACIA)

  const cargar = useCallback(async () => {
    if (!token) return
    setCargando(true)
    try {
      const [lista, prov] = await Promise.all([listarCompras(token, aplicada), listarProveedores(token)])
      setDatos(lista)
      setProveedores(prov.proveedores.filter((p) => p.activo))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar las compras.')
    } finally {
      setCargando(false)
    }
  }, [token, aplicada])

  useEffect(() => { void cargar() }, [cargar])
  useEffect(() => { setAplicada(busqueda.trim()) }, [busqueda])

  const abrir = (c?: Compra) => {
    setEditando(c ?? null)
    setForm(c ? {
      proveedor_id: String(c.proveedor_id),
      fecha: c.fecha.slice(0, 10),
      numero_documento: c.numero_documento ?? '',
      tipo: c.tipo,
      monto_bob: c.monto_bob === null ? '' : String(c.monto_bob),
      monto_usd: c.monto_usd === null ? '' : String(c.monto_usd),
      moneda: c.moneda,
      estado: c.estado,
      observaciones: c.observaciones ?? '',
    } : COMPRA_VACIA)
    setModal(c ? 'editar' : 'crear')
  }

  const guardar = async () => {
    if (!token) return
    setGuardando(true)
    setError(undefined)
    try {
      const cuerpo = {
        proveedor_id: Number(form.proveedor_id),
        fecha: form.fecha,
        numero_documento: form.numero_documento.trim() || null,
        tipo: form.tipo,
        monto_bob: form.monto_bob ? Number(form.monto_bob) : null,
        monto_usd: form.monto_usd ? Number(form.monto_usd) : null,
        moneda: form.moneda,
        estado: form.estado,
        observaciones: form.observaciones.trim() || null,
      }
      const r = editando ? await editarCompra(token, editando.id, cuerpo) : await crearCompra(token, cuerpo)
      setAviso(r.message)
      setModal(null)
      await cargar()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo guardar la compra.')
    } finally {
      setGuardando(false)
    }
  }

  const confirmarBaja = async () => {
    if (!token || !baja) return
    setGuardando(true)
    try {
      setAviso((await eliminarCompra(token, baja.id)).message)
      setBaja(null)
      await cargar()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo eliminar la compra.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="animate-blurred-fade-in space-y-6">
      <Encabezado module={module} accion={<BotonNuevo texto="Nueva compra" onClick={() => abrir()} />} />
      {aviso && <Banner tipo="ok">{aviso}</Banner>}
      {error && <Banner tipo="error">{error}</Banner>}
      {datos && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi titulo="Compras" valor={String(datos.resumen.compras)} icono="cart" />
          <Kpi titulo="Total BOB" valor={bs(datos.resumen.total_bob)} icono="wallet" />
          <Kpi titulo="Total USD" valor={bs(datos.resumen.total_usd, 'USD')} icono="wallet" />
          <Kpi titulo="Pendientes" valor={String(datos.resumen.pendientes)} icono="clock" />
        </div>
      )}
      <Panel titulo="Compras registradas" extra={<Buscador valor={busqueda} onChange={setBusqueda} placeholder="Proveedor o documento" />}>
        {cargando ? <Cargando /> : !datos || datos.compras.length === 0 ? <Vacio texto="Sin compras registradas." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-240 text-left text-sm">
              <thead>
                <tr className="border-b border-navy-100 text-[11px] uppercase tracking-widest text-navy-400">
                  <th className="px-5 py-3 font-bold">Fecha</th>
                  <th className="px-4 py-3 font-bold">Proveedor</th>
                  <th className="px-4 py-3 font-bold">Documento</th>
                  <th className="px-4 py-3 font-bold">Tipo</th>
                  <th className="px-4 py-3 text-right font-bold">Monto</th>
                  <th className="px-4 py-3 font-bold">Estado</th>
                  <th className="px-5 py-3 text-right font-bold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-50">
                {datos.compras.map((c) => (
                  <tr key={c.id} className="hover:bg-navy-50/50">
                    <td className="px-5 py-3 tabular-nums text-navy-700">{c.fecha}</td>
                    <td className="px-4 py-3 font-medium text-navy-900">{c.proveedor}</td>
                    <td className="px-4 py-3 text-navy-600">{c.numero_documento ?? '—'}</td>
                    <td className="px-4 py-3 text-navy-600">{c.tipo}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-navy-900">{bs(Number(c.moneda === 2 ? c.monto_usd ?? 0 : c.monto_bob ?? 0), c.moneda === 2 ? 'USD' : 'BOB')}</td>
                    <td className="px-4 py-3"><EstadoBadge estado={c.estado} /></td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1">
                        <button type="button" onClick={() => abrir(c)} className="rounded-lg p-1.5 text-navy-400 hover:bg-navy-100 hover:text-navy-700" title="Editar"><Icon name="edit" className="h-4 w-4" /></button>
                        <button type="button" onClick={() => setBaja(c)} className="rounded-lg p-1.5 text-navy-400 hover:bg-red-50 hover:text-red-600" title="Eliminar"><Icon name="trash-2" className="h-4 w-4" /></button>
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
        <FormDrawer titulo={modal === 'editar' ? 'Editar compra' : 'Nueva compra'} textoEnviar={modal === 'editar' ? 'Guardar' : 'Registrar'} enviando={guardando} onClose={() => setModal(null)} onSubmit={(e) => { e.preventDefault(); void guardar() }}>
          <div className="space-y-4">
            <label className="block"><span className={labelClase}>Proveedor *</span>
              <select required value={form.proveedor_id} onChange={(e) => setForm((f) => ({ ...f, proveedor_id: e.target.value }))} className={`mt-1.5 ${inputClase}`}>
                <option value="">Selecciona</option>
                {proveedores.map((p) => <option key={p.id} value={p.id}>{p.razon_social}</option>)}
              </select>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className={labelClase}>Fecha *</span>
                <input type="date" required value={form.fecha} onChange={(e) => setForm((f) => ({ ...f, fecha: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
              <label className="block"><span className={labelClase}>Tipo</span>
                <select value={form.tipo} onChange={(e) => setForm((f) => ({ ...f, tipo: e.target.value }))} className={`mt-1.5 ${inputClase}`}>
                  <option value="COMPRA">Compra</option>
                  <option value="SERVICIO">Servicio</option>
                </select>
              </label>
            </div>
            <label className="block"><span className={labelClase}>N.º documento</span>
              <input maxLength={40} value={form.numero_documento} onChange={(e) => setForm((f) => ({ ...f, numero_documento: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
            </label>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block"><span className={labelClase}>Monto BOB</span>
                <input type="number" min="0" step="0.01" value={form.monto_bob} onChange={(e) => setForm((f) => ({ ...f, monto_bob: e.target.value, monto_usd: e.target.value ? '' : f.monto_usd }))} className={`mt-1.5 ${inputClase}`} />
              </label>
              <label className="block"><span className={labelClase}>Monto USD</span>
                <input type="number" min="0" step="0.01" value={form.monto_usd} onChange={(e) => setForm((f) => ({ ...f, monto_usd: e.target.value, monto_bob: e.target.value ? '' : f.monto_bob }))} className={`mt-1.5 ${inputClase}`} />
              </label>
              <label className="block"><span className={labelClase}>Moneda</span>
                <select value={form.moneda} onChange={(e) => setForm((f) => ({ ...f, moneda: Number(e.target.value) }))} className={`mt-1.5 ${inputClase}`}>
                  <option value={1}>BOB</option>
                  <option value={2}>USD</option>
                </select>
              </label>
            </div>
            <label className="block"><span className={labelClase}>Estado</span>
              <select value={form.estado} onChange={(e) => setForm((f) => ({ ...f, estado: e.target.value }))} className={`mt-1.5 ${inputClase}`}>
                <option value="PENDIENTE">Pendiente</option>
                <option value="PAGADA">Pagada</option>
              </select>
            </label>
            <label className="block"><span className={labelClase}>Observaciones</span>
              <textarea rows={2} maxLength={255} value={form.observaciones} onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
            </label>
          </div>
        </FormDrawer>
      )}
      {baja && (
        <ConfirmDialog titulo="Eliminar compra" subtitulo={`${baja.proveedor} · ${baja.fecha}`} textoConfirmar="Eliminar" procesando={guardando} onClose={() => setBaja(null)} onConfirm={() => void confirmarBaja()}>
          <p>Esta acción elimina la compra. No se puede si tiene cuentas por pagar asociadas.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}

/* ==================================================================== */
/* CUENTAS POR PAGAR                                                    */
/* ==================================================================== */
const CXP_VACIA = { proveedor_id: '', fecha: hoy(), fecha_vencimiento: '', numero_documento: '', monto_bob: '', monto_usd: '', moneda: 1, observaciones: '' }

export function CxpModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [datos, setDatos] = useState<ListadoCxp | null>(null)
  const [proveedores, setProveedores] = useState<Proveedor[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [aviso, setAviso] = useState<string | undefined>()
  const [busqueda, setBusqueda] = useState('')
  const [aplicada, setAplicada] = useState('')
  const [modal, setModal] = useState<'crear' | 'editar' | null>(null)
  const [editando, setEditando] = useState<CuentaPorPagar | null>(null)
  const [form, setForm] = useState(CXP_VACIA)
  const [pago, setPago] = useState<CuentaPorPagar | null>(null)
  const [formPago, setFormPago] = useState({ fecha: hoy(), monto: '', numero_documento_pago: '', observaciones: '' })
  const [baja, setBaja] = useState<CuentaPorPagar | null>(null)
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    if (!token) return
    setCargando(true)
    try {
      const [lista, prov] = await Promise.all([listarCxp(token, aplicada), listarProveedores(token)])
      setDatos(lista)
      setProveedores(prov.proveedores.filter((p) => p.activo))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar las cuentas por pagar.')
    } finally {
      setCargando(false)
    }
  }, [token, aplicada])

  useEffect(() => { void cargar() }, [cargar])
  useEffect(() => { setAplicada(busqueda.trim()) }, [busqueda])

  const abrir = (c?: CuentaPorPagar) => {
    setEditando(c ?? null)
    setForm(c ? {
      proveedor_id: String(c.proveedor_id),
      fecha: c.fecha.slice(0, 10),
      fecha_vencimiento: c.fecha_vencimiento?.slice(0, 10) ?? '',
      numero_documento: c.numero_documento ?? '',
      monto_bob: c.monto_bob === null ? '' : String(c.monto_bob),
      monto_usd: c.monto_usd === null ? '' : String(c.monto_usd),
      moneda: c.moneda,
      observaciones: c.observaciones ?? '',
    } : CXP_VACIA)
    setModal(c ? 'editar' : 'crear')
  }

  const guardar = async () => {
    if (!token) return
    setGuardando(true)
    setError(undefined)
    try {
      const cuerpo = {
        proveedor_id: Number(form.proveedor_id),
        compra_id: editando?.compra_id ?? null,
        fecha: form.fecha,
        fecha_vencimiento: form.fecha_vencimiento || null,
        numero_documento: form.numero_documento.trim() || null,
        monto_bob: form.monto_bob ? Number(form.monto_bob) : null,
        monto_usd: form.monto_usd ? Number(form.monto_usd) : null,
        moneda: form.moneda,
        observaciones: form.observaciones.trim() || null,
      }
      const r = editando ? await editarCxp(token, editando.id, cuerpo) : await crearCxp(token, cuerpo)
      setAviso(r.message)
      setModal(null)
      await cargar()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo guardar la cuenta por pagar.')
    } finally {
      setGuardando(false)
    }
  }

  const guardarPago = async () => {
    if (!token || !pago) return
    setGuardando(true)
    setError(undefined)
    try {
      const r = await registrarPagoCxp(token, pago.id, {
        fecha: formPago.fecha,
        monto: Number(formPago.monto),
        moneda: pago.moneda,
        numero_documento_pago: formPago.numero_documento_pago.trim() || null,
        observaciones: formPago.observaciones.trim() || null,
      })
      setAviso(r.message)
      setPago(null)
      setFormPago({ fecha: hoy(), monto: '', numero_documento_pago: '', observaciones: '' })
      await cargar()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo registrar el pago.')
    } finally {
      setGuardando(false)
    }
  }

  const confirmarBaja = async () => {
    if (!token || !baja) return
    setGuardando(true)
    try {
      setAviso((await eliminarCxp(token, baja.id)).message)
      setBaja(null)
      await cargar()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo eliminar la cuenta.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="animate-blurred-fade-in space-y-6">
      <Encabezado module={module} accion={<BotonNuevo texto="Nueva cuenta" onClick={() => abrir()} />} />
      {aviso && <Banner tipo="ok">{aviso}</Banner>}
      {error && <Banner tipo="error">{error}</Banner>}
      {datos && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi titulo="Cuentas" valor={String(datos.resumen.cuentas)} icono="receipt" />
          <Kpi titulo="Pendiente BOB" valor={bs(datos.resumen.pendiente_bob)} icono="trending-down" />
          <Kpi titulo="Pendiente USD" valor={bs(datos.resumen.pendiente_usd, 'USD')} icono="trending-down" />
          <Kpi titulo="Vencidas" valor={String(datos.resumen.vencidas)} icono="alert-triangle" />
        </div>
      )}
      <Panel titulo="Cuentas por pagar" extra={<Buscador valor={busqueda} onChange={setBusqueda} placeholder="Proveedor o documento" />}>
        {cargando ? <Cargando /> : !datos || datos.cuentas.length === 0 ? <Vacio texto="Sin cuentas por pagar registradas." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-250 text-left text-sm">
              <thead>
                <tr className="border-b border-navy-100 text-[11px] uppercase tracking-widest text-navy-400">
                  <th className="px-5 py-3 font-bold">Proveedor</th>
                  <th className="px-4 py-3 font-bold">Documento</th>
                  <th className="px-4 py-3 font-bold">Vence</th>
                  <th className="px-4 py-3 text-right font-bold">Monto</th>
                  <th className="px-4 py-3 text-right font-bold">Pagado</th>
                  <th className="px-4 py-3 text-right font-bold">Saldo</th>
                  <th className="px-4 py-3 font-bold">Estado</th>
                  <th className="px-5 py-3 text-right font-bold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-50">
                {datos.cuentas.map((c) => (
                  <tr key={c.id} className="hover:bg-navy-50/50">
                    <td className="px-5 py-3 font-medium text-navy-900">{c.proveedor}</td>
                    <td className="px-4 py-3 text-navy-600">{c.numero_documento ?? `#${c.id}`}</td>
                    <td className={`px-4 py-3 tabular-nums ${c.vencida ? 'font-semibold text-red-600' : 'text-navy-600'}`}>{c.fecha_vencimiento ?? '—'}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-navy-800">{bs(Number(c.moneda === 2 ? c.monto_usd ?? 0 : c.monto_bob ?? 0), c.moneda === 2 ? 'USD' : 'BOB')}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-emerald-600">{bs(c.pagado, c.moneda === 2 ? 'USD' : 'BOB')}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-navy-900">{bs(c.saldo, c.moneda === 2 ? 'USD' : 'BOB')}</td>
                    <td className="px-4 py-3"><EstadoBadge estado={c.estado} /></td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1">
                        <button type="button" onClick={() => { setPago(c); setFormPago({ fecha: hoy(), monto: String(c.saldo), numero_documento_pago: '', observaciones: '' }) }} disabled={c.saldo <= 0} className="rounded-lg px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-30" title="Registrar pago">Pagar</button>
                        <button type="button" onClick={() => abrir(c)} className="rounded-lg p-1.5 text-navy-400 hover:bg-navy-100 hover:text-navy-700" title="Editar"><Icon name="edit" className="h-4 w-4" /></button>
                        <button type="button" onClick={() => setBaja(c)} className="rounded-lg p-1.5 text-navy-400 hover:bg-red-50 hover:text-red-600" title="Eliminar"><Icon name="trash-2" className="h-4 w-4" /></button>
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
        <FormDrawer titulo={modal === 'editar' ? 'Editar cuenta por pagar' : 'Nueva cuenta por pagar'} textoEnviar={modal === 'editar' ? 'Guardar' : 'Registrar'} enviando={guardando} onClose={() => setModal(null)} onSubmit={(e) => { e.preventDefault(); void guardar() }}>
          <div className="space-y-4">
            <label className="block"><span className={labelClase}>Proveedor *</span>
              <select required value={form.proveedor_id} onChange={(e) => setForm((f) => ({ ...f, proveedor_id: e.target.value }))} className={`mt-1.5 ${inputClase}`}>
                <option value="">Selecciona</option>
                {proveedores.map((p) => <option key={p.id} value={p.id}>{p.razon_social}</option>)}
              </select>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className={labelClase}>Fecha *</span>
                <input type="date" required value={form.fecha} onChange={(e) => setForm((f) => ({ ...f, fecha: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
              <label className="block"><span className={labelClase}>Vencimiento</span>
                <input type="date" value={form.fecha_vencimiento} onChange={(e) => setForm((f) => ({ ...f, fecha_vencimiento: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
            </div>
            <label className="block"><span className={labelClase}>N.º documento</span>
              <input maxLength={40} value={form.numero_documento} onChange={(e) => setForm((f) => ({ ...f, numero_documento: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
            </label>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block"><span className={labelClase}>Monto BOB</span>
                <input type="number" min="0" step="0.01" value={form.monto_bob} onChange={(e) => setForm((f) => ({ ...f, monto_bob: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
              <label className="block"><span className={labelClase}>Monto USD</span>
                <input type="number" min="0" step="0.01" value={form.monto_usd} onChange={(e) => setForm((f) => ({ ...f, monto_usd: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
              <label className="block"><span className={labelClase}>Moneda</span>
                <select value={form.moneda} onChange={(e) => setForm((f) => ({ ...f, moneda: Number(e.target.value) }))} className={`mt-1.5 ${inputClase}`}>
                  <option value={1}>BOB</option>
                  <option value={2}>USD</option>
                </select>
              </label>
            </div>
            <label className="block"><span className={labelClase}>Observaciones</span>
              <textarea rows={2} maxLength={255} value={form.observaciones} onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
            </label>
          </div>
        </FormDrawer>
      )}
      {pago && (
        <FormDrawer titulo="Registrar pago" subtitulo={`${pago.proveedor} · saldo ${bs(pago.saldo, pago.moneda === 2 ? 'USD' : 'BOB')}`} textoEnviar="Registrar pago" enviando={guardando} onClose={() => setPago(null)} onSubmit={(e) => { e.preventDefault(); void guardarPago() }}>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className={labelClase}>Fecha *</span>
                <input type="date" required value={formPago.fecha} onChange={(e) => setFormPago((f) => ({ ...f, fecha: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
              <label className="block"><span className={labelClase}>Monto *</span>
                <input type="number" required min="0.01" step="0.01" max={pago.saldo} value={formPago.monto} onChange={(e) => setFormPago((f) => ({ ...f, monto: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
            </div>
            <label className="block"><span className={labelClase}>N.º comprobante de pago</span>
              <input maxLength={40} value={formPago.numero_documento_pago} onChange={(e) => setFormPago((f) => ({ ...f, numero_documento_pago: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
            </label>
            <label className="block"><span className={labelClase}>Observaciones</span>
              <textarea rows={2} maxLength={255} value={formPago.observaciones} onChange={(e) => setFormPago((f) => ({ ...f, observaciones: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
            </label>
          </div>
        </FormDrawer>
      )}
      {baja && (
        <ConfirmDialog titulo="Eliminar cuenta por pagar" subtitulo={baja.proveedor} textoConfirmar="Eliminar" procesando={guardando} onClose={() => setBaja(null)} onConfirm={() => void confirmarBaja()}>
          <p>No se puede eliminar si tiene pagos registrados.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}

/* ==================================================================== */
/* CAJAS Y BANCOS                                                       */
/* ==================================================================== */
const CAJA_VACIA = { nombre: '', tipo: 'CAJA' as 'CAJA' | 'BANCO', moneda: 1, banco: '', numero_cuenta: '', saldo_inicial: '0' }

export function CajasBancosModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [datos, setDatos] = useState<ListadoCajas | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [aviso, setAviso] = useState<string | undefined>()
  const [modal, setModal] = useState<'crear' | 'editar' | null>(null)
  const [editando, setEditando] = useState<CajaBanco | null>(null)
  const [form, setForm] = useState(CAJA_VACIA)
  const [baja, setBaja] = useState<CajaBanco | null>(null)
  const [movimientos, setMovimientos] = useState<ListadoMovimientosCaja | null>(null)
  const [cajaMov, setCajaMov] = useState<CajaBanco | null>(null)
  const [formMov, setFormMov] = useState({ tipo: 'INGRESO' as 'INGRESO' | 'EGRESO', fecha: hoy(), monto: '', concepto: '', referencia: '' })
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    if (!token) return
    setCargando(true)
    try {
      setDatos(await listarCajas(token))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar las cajas y bancos.')
    } finally {
      setCargando(false)
    }
  }, [token])

  useEffect(() => { void cargar() }, [cargar])

  const abrir = (c?: CajaBanco) => {
    setEditando(c ?? null)
    setForm(c ? {
      nombre: c.nombre,
      tipo: c.tipo,
      moneda: c.moneda,
      banco: c.banco ?? '',
      numero_cuenta: c.numero_cuenta ?? '',
      saldo_inicial: String(c.saldo_inicial),
    } : CAJA_VACIA)
    setModal(c ? 'editar' : 'crear')
  }

  const guardar = async () => {
    if (!token) return
    setGuardando(true)
    setError(undefined)
    try {
      const cuerpo = {
        nombre: form.nombre.trim(),
        tipo: form.tipo,
        moneda: form.moneda,
        banco: form.banco.trim() || null,
        numero_cuenta: form.numero_cuenta.trim() || null,
        saldo_inicial: Number(form.saldo_inicial) || 0,
      }
      const r = editando ? await editarCaja(token, editando.id, cuerpo) : await crearCaja(token, cuerpo)
      setAviso(r.message)
      setModal(null)
      await cargar()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo guardar la caja/banco.')
    } finally {
      setGuardando(false)
    }
  }

  const abrirMovimientos = async (c: CajaBanco) => {
    if (!token) return
    setCajaMov(c)
    setMovimientos(null)
    setError(undefined)
    try {
      setMovimientos(await listarMovimientosCaja(token, c.id))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar los movimientos.')
    }
  }

  const guardarMovimiento = async () => {
    if (!token || !cajaMov) return
    setGuardando(true)
    setError(undefined)
    try {
      const r = await crearMovimientoCaja(token, cajaMov.id, {
        tipo: formMov.tipo,
        fecha: formMov.fecha,
        monto: Number(formMov.monto),
        concepto: formMov.concepto.trim(),
        referencia: formMov.referencia.trim() || null,
      })
      setAviso(r.message)
      setFormMov({ tipo: 'INGRESO', fecha: hoy(), monto: '', concepto: '', referencia: '' })
      await abrirMovimientos(cajaMov)
      await cargar()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo registrar el movimiento.')
    } finally {
      setGuardando(false)
    }
  }

  const confirmarBaja = async () => {
    if (!token || !baja) return
    setGuardando(true)
    try {
      setAviso((await desactivarCaja(token, baja.id)).message)
      setBaja(null)
      await cargar()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo desactivar la caja/banco.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="animate-blurred-fade-in space-y-6">
      <Encabezado module={module} accion={<BotonNuevo texto="Nueva caja/banco" onClick={() => abrir()} />} />
      {aviso && <Banner tipo="ok">{aviso}</Banner>}
      {error && <Banner tipo="error">{error}</Banner>}
      {datos && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi titulo="Cajas y bancos" valor={String(datos.resumen.cajas)} icono="archive" detalle={`${datos.resumen.activas} activos`} />
          <Kpi titulo="Saldo BOB" valor={bs(datos.resumen.saldo_bob)} icono="wallet" />
          <Kpi titulo="Saldo USD" valor={bs(datos.resumen.saldo_usd, 'USD')} icono="wallet" />
        </div>
      )}
      <Panel titulo="Cajas y bancos">
        {cargando ? <Cargando /> : !datos || datos.cajas.length === 0 ? <Vacio texto="Sin cajas ni bancos registrados." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-220 text-left text-sm">
              <thead>
                <tr className="border-b border-navy-100 text-[11px] uppercase tracking-widest text-navy-400">
                  <th className="px-5 py-3 font-bold">Nombre</th>
                  <th className="px-4 py-3 font-bold">Tipo</th>
                  <th className="px-4 py-3 font-bold">Banco / cuenta</th>
                  <th className="px-4 py-3 text-right font-bold">Saldo inicial</th>
                  <th className="px-4 py-3 text-right font-bold">Saldo actual</th>
                  <th className="px-4 py-3 font-bold">Estado</th>
                  <th className="px-5 py-3 text-right font-bold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-50">
                {datos.cajas.map((c) => (
                  <tr key={c.id} className={`hover:bg-navy-50/50 ${c.activo ? '' : 'opacity-60'}`}>
                    <td className="px-5 py-3 font-semibold text-navy-900">{c.nombre}</td>
                    <td className="px-4 py-3 text-navy-600">{c.tipo}</td>
                    <td className="px-4 py-3 text-navy-500">{c.banco ?? '—'}{c.numero_cuenta ? ` · ${c.numero_cuenta}` : ''}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-navy-600">{bs(Number(c.saldo_inicial), c.moneda_descripcion)}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-navy-900">{bs(c.saldo, c.moneda_descripcion)}</td>
                    <td className="px-4 py-3"><EstadoBadge estado={c.activo ? 'ACTIVO' : 'INACTIVO'} /></td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1">
                        <button type="button" onClick={() => void abrirMovimientos(c)} className="rounded-lg px-2 py-1 text-[11px] font-semibold text-navy-600 hover:bg-navy-100">Movimientos</button>
                        <button type="button" onClick={() => abrir(c)} className="rounded-lg p-1.5 text-navy-400 hover:bg-navy-100 hover:text-navy-700" title="Editar"><Icon name="edit" className="h-4 w-4" /></button>
                        <button type="button" onClick={() => setBaja(c)} disabled={!c.activo} className="rounded-lg p-1.5 text-navy-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30" title="Desactivar"><Icon name="trash-2" className="h-4 w-4" /></button>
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
        <FormDrawer titulo={modal === 'editar' ? 'Editar caja/banco' : 'Nueva caja/banco'} textoEnviar={modal === 'editar' ? 'Guardar' : 'Crear'} enviando={guardando} onClose={() => setModal(null)} onSubmit={(e) => { e.preventDefault(); void guardar() }}>
          <div className="space-y-4">
            <label className="block"><span className={labelClase}>Nombre *</span>
              <input required maxLength={80} value={form.nombre} onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))} className={`mt-1.5 ${inputClase}`} placeholder="Caja chica, Banco Unión…" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className={labelClase}>Tipo</span>
                <select value={form.tipo} onChange={(e) => setForm((f) => ({ ...f, tipo: e.target.value as 'CAJA' | 'BANCO' }))} className={`mt-1.5 ${inputClase}`}>
                  <option value="CAJA">Caja</option>
                  <option value="BANCO">Banco</option>
                </select>
              </label>
              <label className="block"><span className={labelClase}>Moneda</span>
                <select value={form.moneda} onChange={(e) => setForm((f) => ({ ...f, moneda: Number(e.target.value) }))} className={`mt-1.5 ${inputClase}`}>
                  <option value={1}>BOB</option>
                  <option value={2}>USD</option>
                </select>
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className={labelClase}>Banco</span>
                <input maxLength={80} value={form.banco} onChange={(e) => setForm((f) => ({ ...f, banco: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
              <label className="block"><span className={labelClase}>N.º cuenta</span>
                <input maxLength={40} value={form.numero_cuenta} onChange={(e) => setForm((f) => ({ ...f, numero_cuenta: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
            </div>
            <label className="block"><span className={labelClase}>Saldo inicial</span>
              <input type="number" step="0.01" value={form.saldo_inicial} onChange={(e) => setForm((f) => ({ ...f, saldo_inicial: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
            </label>
          </div>
        </FormDrawer>
      )}
      {cajaMov && (
        <FormDrawer titulo={`Movimientos · ${cajaMov.nombre}`} subtitulo="Ingresos suman; egresos restan del saldo." textoEnviar="Registrar movimiento" enviando={guardando} ancho="lg" onClose={() => setCajaMov(null)} onSubmit={(e) => { e.preventDefault(); void guardarMovimiento() }}>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className={labelClase}>Tipo</span>
                <select value={formMov.tipo} onChange={(e) => setFormMov((f) => ({ ...f, tipo: e.target.value as 'INGRESO' | 'EGRESO' }))} className={`mt-1.5 ${inputClase}`}>
                  <option value="INGRESO">Ingreso</option>
                  <option value="EGRESO">Egreso</option>
                </select>
              </label>
              <label className="block"><span className={labelClase}>Fecha *</span>
                <input type="date" required value={formMov.fecha} onChange={(e) => setFormMov((f) => ({ ...f, fecha: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className={labelClase}>Monto *</span>
                <input type="number" required min="0.01" step="0.01" value={formMov.monto} onChange={(e) => setFormMov((f) => ({ ...f, monto: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
              <label className="block"><span className={labelClase}>Referencia</span>
                <input maxLength={60} value={formMov.referencia} onChange={(e) => setFormMov((f) => ({ ...f, referencia: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
            </div>
            <label className="block"><span className={labelClase}>Concepto *</span>
              <input required maxLength={160} value={formMov.concepto} onChange={(e) => setFormMov((f) => ({ ...f, concepto: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
            </label>
            <div className="rounded-xl bg-navy-50 p-3">
              <p className="text-xs font-bold uppercase tracking-widest text-navy-500">Saldo actual {movimientos ? bs(movimientos.saldo, cajaMov.moneda_descripcion) : '…'}</p>
              {movimientos && movimientos.movimientos.length > 0 && (
                <ul className="mt-2 max-h-52 space-y-1 overflow-y-auto text-xs">
                  {movimientos.movimientos.map((m) => (
                    <li key={m.id} className="flex justify-between gap-2 border-b border-navy-100 pb-1">
                      <span className="text-navy-600">{m.fecha} · {m.concepto}</span>
                      <span className={`font-semibold tabular-nums ${m.tipo === 'INGRESO' ? 'text-emerald-600' : 'text-red-600'}`}>{m.tipo === 'INGRESO' ? '+' : '−'}{bs(Number(m.monto), cajaMov.moneda_descripcion)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </FormDrawer>
      )}
      {baja && (
        <ConfirmDialog titulo="Desactivar caja/banco" subtitulo={baja.nombre} textoConfirmar="Desactivar" procesando={guardando} onClose={() => setBaja(null)} onConfirm={() => void confirmarBaja()}>
          <p>Dejará de estar disponible para nuevos movimientos. El historial se conserva.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
