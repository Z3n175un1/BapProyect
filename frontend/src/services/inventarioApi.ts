import { apiRequest } from './http'

export interface Producto {
  id: number
  codigo: string
  nombre: string
  descripcion: string | null
  unidad: string
  precio_compra: number | null
  precio_venta: number | null
  stock_minimo: number
  stock: number
  activo: boolean
  bajo_minimo: boolean
}

export interface ListadoProductos {
  total: number
  resumen: {
    productos: number
    activos: number
    stock_total: number
    valor_compra: number
    bajo_minimo: number
  }
  productos: Producto[]
}

export interface MovimientoInventario {
  id: number
  producto_id: number
  codigo: string
  nombre: string
  tipo: 'ENTRADA' | 'SALIDA' | 'AJUSTE'
  cantidad: number
  costo_unitario: number | null
  motivo: string | null
  referencia: string | null
  fecha: string
  usuario: string | null
}

export interface ListadoMovimientosInventario {
  total: number
  movimientos: MovimientoInventario[]
}

export interface DatosProducto {
  codigo: string
  nombre: string
  descripcion: string | null
  unidad: string
  precio_compra: number | null
  precio_venta: number | null
  stock_minimo: number
}

export interface DatosMovimientoInventario {
  producto_id: number
  tipo: 'ENTRADA' | 'SALIDA' | 'AJUSTE'
  cantidad: number
  costo_unitario: number | null
  motivo: string | null
  referencia: string | null
  fecha: string
}

export function listarProductos(token: string, busqueda = ''): Promise<ListadoProductos> {
  const query = busqueda.trim() ? `?busqueda=${encodeURIComponent(busqueda.trim())}` : ''
  return apiRequest<ListadoProductos>(`/inventario${query}`, { token })
}

export function crearProducto(token: string, datos: DatosProducto): Promise<{ message: string; producto_id: number }> {
  return apiRequest<{ message: string; producto_id: number }>('/inventario/productos', {
    method: 'POST',
    token,
    body: datos,
  })
}

export function editarProducto(token: string, id: number, datos: DatosProducto): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/inventario/productos/${id}`, { method: 'PUT', token, body: datos })
}

export function desactivarProducto(token: string, id: number): Promise<string> {
  return apiRequest<{ message: string }>(`/inventario/productos/${id}`, { method: 'DELETE', token }).then((r) => r.message)
}

export function listarMovimientosInventario(
  token: string,
  filtros: { producto_id?: number; tipo?: string; desde?: string; hasta?: string } = {},
): Promise<ListadoMovimientosInventario> {
  const partes = new URLSearchParams()
  if (filtros.producto_id) partes.set('producto_id', String(filtros.producto_id))
  if (filtros.tipo) partes.set('tipo', filtros.tipo)
  if (filtros.desde) partes.set('desde', filtros.desde)
  if (filtros.hasta) partes.set('hasta', filtros.hasta)
  const query = partes.toString()
  return apiRequest<ListadoMovimientosInventario>(`/inventario/movimientos${query ? `?${query}` : ''}`, { token })
}

export function registrarMovimientoInventario(
  token: string,
  datos: DatosMovimientoInventario,
): Promise<{ message: string; movimiento_id: number }> {
  return apiRequest<{ message: string; movimiento_id: number }>('/inventario/movimientos', {
    method: 'POST',
    token,
    body: datos,
  })
}
