import { useCallback, useEffect, useState } from 'react'
import Icon from '../ui/Icon'
import FormDrawer from '../ui/FormDrawer'
import ConfirmDialog from '../ui/ConfirmDialog'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import {
  crearProducto,
  desactivarProducto,
  editarProducto,
  listarMovimientosInventario,
  listarProductos,
  registrarMovimientoInventario,
  type ListadoMovimientosInventario,
  type ListadoProductos,
  type Producto,
} from '../../services/inventarioApi'
import { ApiError } from '../../services/http'
import { Banner, Cargando, Kpi, Panel, Vacio, bs, inputClase, labelClase } from './ModulePrimitives'

type Vista = 'productos' | 'movimientos'

const PRODUCTO_VACIO = {
  codigo: '',
  nombre: '',
  descripcion: '',
  unidad: 'UNIDAD',
  precio_compra: '',
  precio_venta: '',
  stock_minimo: '0',
}

const MOVIMIENTO_VACIO = {
  producto_id: '',
  tipo: 'ENTRADA' as 'ENTRADA' | 'SALIDA' | 'AJUSTE',
  cantidad: '',
  costo_unitario: '',
  motivo: '',
  referencia: '',
  fecha: new Date().toISOString().slice(0, 10),
}

export default function InventarioModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [vista, setVista] = useState<Vista>('productos')
  const [error, setError] = useState<string | undefined>()
  const [aviso, setAviso] = useState<string | undefined>()

  const [productos, setProductos] = useState<ListadoProductos | null>(null)
  const [cargandoProductos, setCargandoProductos] = useState(true)
  const [busqueda, setBusqueda] = useState('')
  const [aplicada, setAplicada] = useState('')

  const [movimientos, setMovimientos] = useState<ListadoMovimientosInventario | null>(null)
  const [cargandoMovimientos, setCargandoMovimientos] = useState(false)

  const [modalProducto, setModalProducto] = useState<'crear' | 'editar' | null>(null)
  const [editando, setEditando] = useState<Producto | null>(null)
  const [formProducto, setFormProducto] = useState(PRODUCTO_VACIO)
  const [modalMovimiento, setModalMovimiento] = useState(false)
  const [formMovimiento, setFormMovimiento] = useState(MOVIMIENTO_VACIO)
  const [baja, setBaja] = useState<Producto | null>(null)
  const [guardando, setGuardando] = useState(false)

  const cargarProductos = useCallback(async () => {
    if (!token) return
    setCargandoProductos(true)
    try {
      setProductos(await listarProductos(token, aplicada))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cargar el inventario.')
    } finally {
      setCargandoProductos(false)
    }
  }, [token, aplicada])

  const cargarMovimientos = useCallback(async () => {
    if (!token) return
    setCargandoMovimientos(true)
    try {
      setMovimientos(await listarMovimientosInventario(token))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar los movimientos.')
    } finally {
      setCargandoMovimientos(false)
    }
  }, [token])

  useEffect(() => { void cargarProductos() }, [cargarProductos])
  useEffect(() => { if (vista === 'movimientos') void cargarMovimientos() }, [vista, cargarMovimientos])

  const abrirCrear = () => {
    setEditando(null)
    setFormProducto(PRODUCTO_VACIO)
    setModalProducto('crear')
  }

  const abrirEditar = (producto: Producto) => {
    setEditando(producto)
    setFormProducto({
      codigo: producto.codigo,
      nombre: producto.nombre,
      descripcion: producto.descripcion ?? '',
      unidad: producto.unidad,
      precio_compra: producto.precio_compra === null ? '' : String(producto.precio_compra),
      precio_venta: producto.precio_venta === null ? '' : String(producto.precio_venta),
      stock_minimo: String(producto.stock_minimo),
    })
    setModalProducto('editar')
  }

  const guardarProducto = async () => {
    if (!token) return
    setGuardando(true)
    setError(undefined)
    try {
      const datos = {
        codigo: formProducto.codigo.trim(),
        nombre: formProducto.nombre.trim(),
        descripcion: formProducto.descripcion.trim() || null,
        unidad: formProducto.unidad.trim() || 'UNIDAD',
        precio_compra: formProducto.precio_compra ? Number(formProducto.precio_compra) : null,
        precio_venta: formProducto.precio_venta ? Number(formProducto.precio_venta) : null,
        stock_minimo: formProducto.stock_minimo ? Number(formProducto.stock_minimo) : 0,
      }
      const r = editando
        ? await editarProducto(token, editando.id, datos)
        : await crearProducto(token, datos)
      setAviso(r.message)
      setModalProducto(null)
      await cargarProductos()
      if (vista === 'movimientos') await cargarMovimientos()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo guardar el producto.')
    } finally {
      setGuardando(false)
    }
  }

  const guardarMovimiento = async () => {
    if (!token) return
    setGuardando(true)
    setError(undefined)
    try {
      const r = await registrarMovimientoInventario(token, {
        producto_id: Number(formMovimiento.producto_id),
        tipo: formMovimiento.tipo,
        cantidad: Number(formMovimiento.cantidad),
        costo_unitario: formMovimiento.costo_unitario ? Number(formMovimiento.costo_unitario) : null,
        motivo: formMovimiento.motivo.trim() || null,
        referencia: formMovimiento.referencia.trim() || null,
        fecha: formMovimiento.fecha,
      })
      setAviso(r.message)
      setModalMovimiento(false)
      setFormMovimiento(MOVIMIENTO_VACIO)
      await cargarProductos()
      if (vista === 'movimientos') await cargarMovimientos()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo registrar el movimiento.')
    } finally {
      setGuardando(false)
    }
  }

  const confirmarBaja = async () => {
    if (!token || !baja) return
    setGuardando(true)
    setError(undefined)
    try {
      setAviso(await desactivarProducto(token, baja.id))
      setBaja(null)
      await cargarProductos()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo desactivar el producto.')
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
        <div className="flex gap-2">
          <button type="button" onClick={() => { setAviso(undefined); abrirCrear() }} className="inline-flex items-center gap-2 rounded-full bg-navy-950 px-4 py-1.5 text-xs font-semibold text-white hover:bg-navy-800">
            <Icon name="plus" className="h-3.5 w-3.5" /> Nuevo producto
          </button>
          <button
            type="button"
            onClick={() => {
              setAviso(undefined)
              setFormMovimiento({ ...MOVIMIENTO_VACIO, producto_id: productos?.productos[0] ? String(productos.productos[0].id) : '' })
              setModalMovimiento(true)
            }}
            className="inline-flex items-center gap-2 rounded-full border border-navy-200 bg-white px-4 py-1.5 text-xs font-semibold text-navy-700 hover:bg-navy-50"
          >
            <Icon name="archive" className="h-3.5 w-3.5" /> Registrar movimiento
          </button>
        </div>
      </header>

      {aviso && <Banner tipo="ok">{aviso}</Banner>}
      {error && <Banner tipo="error">{error}</Banner>}

      {productos && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi titulo="Productos" valor={String(productos.resumen.productos)} icono="package" detalle={`${productos.resumen.activos} activos`} />
          <Kpi titulo="Stock total" valor={String(productos.resumen.stock_total)} icono="archive" />
          <Kpi titulo="Valor compra" valor={bs(productos.resumen.valor_compra)} icono="wallet" />
          <Kpi titulo="Bajo mínimo" valor={String(productos.resumen.bajo_minimo)} icono="alert-triangle" />
        </div>
      )}

      <div className="flex gap-1 rounded-xl bg-navy-100/60 p-1">
        {(['productos', 'movimientos'] as Vista[]).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setVista(tab)}
            className={`flex-1 rounded-lg px-4 py-2 text-xs font-bold uppercase tracking-widest transition ${vista === tab ? 'bg-white text-navy-950 shadow-sm' : 'text-navy-500 hover:text-navy-700'}`}
          >
            {tab === 'productos' ? 'Productos' : 'Movimientos'}
          </button>
        ))}
      </div>

      {vista === 'productos' ? (
        <Panel
          titulo="Catálogo de productos"
          extra={
            <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); setAplicada(busqueda.trim()) }}>
              <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Código o nombre" className="w-48 rounded-lg border border-navy-200 px-3 py-1.5 text-xs" />
              <button type="submit" className="rounded-lg bg-navy-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800">Buscar</button>
            </form>
          }
        >
          {cargandoProductos ? <Cargando /> : !productos || productos.productos.length === 0 ? <Vacio texto="Sin productos registrados." /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-240 text-left text-sm">
                <thead>
                  <tr className="border-b border-navy-100 text-[11px] uppercase tracking-widest text-navy-400">
                    <th className="px-5 py-3 font-bold">Código</th>
                    <th className="px-4 py-3 font-bold">Producto</th>
                    <th className="px-4 py-3 font-bold">Unidad</th>
                    <th className="px-4 py-3 text-right font-bold">Stock</th>
                    <th className="px-4 py-3 text-right font-bold">Compra</th>
                    <th className="px-4 py-3 text-right font-bold">Venta</th>
                    <th className="px-4 py-3 font-bold">Estado</th>
                    <th className="px-5 py-3 text-right font-bold">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-50">
                  {productos.productos.map((producto) => (
                    <tr key={producto.id} className={`hover:bg-navy-50/50 ${producto.activo ? '' : 'opacity-60'}`}>
                      <td className="px-5 py-3 font-mono text-xs text-navy-600">{producto.codigo}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-navy-900">{producto.nombre}</p>
                        {producto.descripcion && <p className="truncate text-xs text-navy-400">{producto.descripcion}</p>}
                      </td>
                      <td className="px-4 py-3 text-navy-600">{producto.unidad}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        <span className={`font-bold ${producto.bajo_minimo ? 'text-red-600' : 'text-navy-900'}`}>{producto.stock}</span>
                        <span className="block text-[11px] text-navy-400">mín. {producto.stock_minimo}</span>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-navy-600">{producto.precio_compra === null ? '—' : bs(producto.precio_compra)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-navy-600">{producto.precio_venta === null ? '—' : bs(producto.precio_venta)}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${producto.activo ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-navy-50 text-navy-500 ring-navy-200'}`}>
                          {producto.activo ? 'ACTIVO' : 'INACTIVO'}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1">
                          <button type="button" onClick={() => abrirEditar(producto)} className="rounded-lg p-1.5 text-navy-400 hover:bg-navy-100 hover:text-navy-700" title="Editar">
                            <Icon name="edit" className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => setBaja(producto)} disabled={!producto.activo} className="rounded-lg p-1.5 text-navy-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30" title="Desactivar">
                            <Icon name="trash-2" className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      ) : (
        <Panel titulo="Movimientos de inventario">
          {cargandoMovimientos ? <Cargando /> : !movimientos || movimientos.movimientos.length === 0 ? <Vacio texto="Sin movimientos registrados." /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-240 text-left text-sm">
                <thead>
                  <tr className="border-b border-navy-100 text-[11px] uppercase tracking-widest text-navy-400">
                    <th className="px-5 py-3 font-bold">Fecha</th>
                    <th className="px-4 py-3 font-bold">Producto</th>
                    <th className="px-4 py-3 font-bold">Tipo</th>
                    <th className="px-4 py-3 text-right font-bold">Cantidad</th>
                    <th className="px-4 py-3 text-right font-bold">Costo unit.</th>
                    <th className="px-4 py-3 font-bold">Motivo</th>
                    <th className="px-5 py-3 font-bold">Usuario</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-50">
                  {movimientos.movimientos.map((mov) => (
                    <tr key={mov.id} className="hover:bg-navy-50/50">
                      <td className="px-5 py-3 tabular-nums text-navy-700">{mov.fecha}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-navy-900">{mov.nombre}</p>
                        <p className="font-mono text-[11px] text-navy-400">{mov.codigo}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${mov.tipo === 'ENTRADA' ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : mov.tipo === 'SALIDA' ? 'bg-red-50 text-red-600 ring-red-200' : 'bg-navy-50 text-navy-600 ring-navy-200'}`}>
                          {mov.tipo}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-navy-900">
                        {mov.tipo === 'SALIDA' ? '−' : mov.tipo === 'ENTRADA' ? '+' : ''}{mov.cantidad}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-navy-600">{mov.costo_unitario === null ? '—' : bs(mov.costo_unitario)}</td>
                      <td className="max-w-xs truncate px-4 py-3 text-navy-600" title={mov.motivo ?? ''}>{mov.motivo ?? '—'}{mov.referencia ? ` · ${mov.referencia}` : ''}</td>
                      <td className="px-5 py-3 text-navy-500">{mov.usuario ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {modalProducto && (
        <FormDrawer
          titulo={modalProducto === 'crear' ? 'Nuevo producto' : 'Editar producto'}
          textoEnviar={modalProducto === 'crear' ? 'Crear' : 'Guardar'}
          enviando={guardando}
          onClose={() => setModalProducto(null)}
          onSubmit={(e) => { e.preventDefault(); void guardarProducto() }}
        >
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={labelClase}>Código *</span>
                <input required maxLength={30} value={formProducto.codigo} onChange={(e) => setFormProducto((f) => ({ ...f, codigo: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
              <label className="block">
                <span className={labelClase}>Unidad</span>
                <input maxLength={20} value={formProducto.unidad} onChange={(e) => setFormProducto((f) => ({ ...f, unidad: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
            </div>
            <label className="block">
              <span className={labelClase}>Nombre *</span>
              <input required maxLength={120} value={formProducto.nombre} onChange={(e) => setFormProducto((f) => ({ ...f, nombre: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
            </label>
            <label className="block">
              <span className={labelClase}>Descripción</span>
              <textarea rows={2} maxLength={200} value={formProducto.descripcion} onChange={(e) => setFormProducto((f) => ({ ...f, descripcion: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
            </label>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block">
                <span className={labelClase}>Precio compra</span>
                <input type="number" min="0" step="0.01" value={formProducto.precio_compra} onChange={(e) => setFormProducto((f) => ({ ...f, precio_compra: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
              <label className="block">
                <span className={labelClase}>Precio venta</span>
                <input type="number" min="0" step="0.01" value={formProducto.precio_venta} onChange={(e) => setFormProducto((f) => ({ ...f, precio_venta: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
              <label className="block">
                <span className={labelClase}>Stock mínimo</span>
                <input type="number" min="0" step="1" value={formProducto.stock_minimo} onChange={(e) => setFormProducto((f) => ({ ...f, stock_minimo: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
            </div>
            <p className="rounded-xl bg-navy-50 px-3 py-2 text-xs text-navy-500">El stock se modifica registrando entradas, salidas o ajustes.</p>
          </div>
        </FormDrawer>
      )}

      {modalMovimiento && (
        <FormDrawer
          titulo="Registrar movimiento"
          subtitulo="Entrada suma stock, salida resta stock y ajuste fija el stock."
          textoEnviar="Registrar"
          enviando={guardando}
          onClose={() => setModalMovimiento(false)}
          onSubmit={(e) => { e.preventDefault(); void guardarMovimiento() }}
        >
          <div className="space-y-4">
            <label className="block">
              <span className={labelClase}>Producto *</span>
              <select required value={formMovimiento.producto_id} onChange={(e) => setFormMovimiento((f) => ({ ...f, producto_id: e.target.value }))} className={`mt-1.5 ${inputClase}`}>
                <option value="">Selecciona un producto</option>
                {productos?.productos.filter((p) => p.activo).map((p) => (
                  <option key={p.id} value={p.id}>{p.codigo} · {p.nombre} (stock {p.stock})</option>
                ))}
              </select>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={labelClase}>Tipo *</span>
                <select value={formMovimiento.tipo} onChange={(e) => setFormMovimiento((f) => ({ ...f, tipo: e.target.value as 'ENTRADA' | 'SALIDA' | 'AJUSTE' }))} className={`mt-1.5 ${inputClase}`}>
                  <option value="ENTRADA">Entrada</option>
                  <option value="SALIDA">Salida</option>
                  <option value="AJUSTE">Ajuste (fija stock)</option>
                </select>
              </label>
              <label className="block">
                <span className={labelClase}>Cantidad *</span>
                <input required type="number" min="0.01" step="0.01" value={formMovimiento.cantidad} onChange={(e) => setFormMovimiento((f) => ({ ...f, cantidad: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={labelClase}>Costo unitario</span>
                <input type="number" min="0" step="0.01" value={formMovimiento.costo_unitario} onChange={(e) => setFormMovimiento((f) => ({ ...f, costo_unitario: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
              <label className="block">
                <span className={labelClase}>Fecha *</span>
                <input required type="date" value={formMovimiento.fecha} onChange={(e) => setFormMovimiento((f) => ({ ...f, fecha: e.target.value }))} className={`mt-1.5 ${inputClase}`} />
              </label>
            </div>
            <label className="block">
              <span className={labelClase}>Motivo</span>
              <input maxLength={200} value={formMovimiento.motivo} onChange={(e) => setFormMovimiento((f) => ({ ...f, motivo: e.target.value }))} className={`mt-1.5 ${inputClase}`} placeholder="Compra, venta, merma…" />
            </label>
            <label className="block">
              <span className={labelClase}>Referencia</span>
              <input maxLength={60} value={formMovimiento.referencia} onChange={(e) => setFormMovimiento((f) => ({ ...f, referencia: e.target.value }))} className={`mt-1.5 ${inputClase}`} placeholder="N.º factura o documento" />
            </label>
          </div>
        </FormDrawer>
      )}

      {baja && (
        <ConfirmDialog
          titulo="Desactivar producto"
          subtitulo={baja.nombre}
          mensaje="El producto dejará de estar disponible para nuevos movimientos, pero su historial se conserva."
          textoConfirmar="Desactivar"
          procesando={guardando}
          onClose={() => setBaja(null)}
          onConfirm={() => void confirmarBaja()}
        />
      )}
    </div>
  )
}
