import { apiRequest } from './http'

/**
 * Módulo gestion_cobros — CUENTAS POR COBRAR (cartera).
 * DDL del dueño: documento_venta + transacciones (cobros y ajustes).
 */

export interface CatalogoCxc {
  clientes: Array<{
    id: number
    razon_social: string
    tipo_documento: string
    numero_documento: string | null
    tipo_cliente: string
  }>
  codigos_movimiento: Array<{ id: number; codigo: string; descripcion: string }>
  monedas: Array<{ id: number; descripcion: string }>
  tipos_movimiento: Array<{ id: number; descripcion: string }>
}

export interface MovimientoCxc {
  id: number
  tipo_movimiento: number
  monto_bob: number | null
  monto_usd: number | null
  fecha_movimiento: string
  numero_documento_pago: string | null
}

export interface DocumentoCxc {
  id: number
  cliente_id: number
  razon_social: string
  codigo_movimiento: number
  codigo: string
  codigo_descripcion: string
  fecha_movimiento: string
  numero_documento: string | null
  monto_bob: number | null
  monto_usd: number | null
  moneda_documento: number
  moneda: string
  fecha_vencimiento: string | null
  cobrado: number
  saldo: number
  estado: 'PENDIENTE' | 'PARCIAL' | 'SALDADO'
  vencido: boolean
  dias_vencido: number
  dias_antiguedad: number
  transacciones: MovimientoCxc[]
}

export interface ResumenCxc {
  documentos: number
  saldados: number
  vencidos: number
  cartera_bob: number
  cartera_usd: number
  saldo_vencido_bob: number
  saldo_vencido_usd: number
  cobrado_bob: number
  cobrado_usd: number
}

export interface ListadoCxc {
  total: number
  resumen: ResumenCxc
  documentos: DocumentoCxc[]
}

export interface DatosDocumento {
  cliente_id: number
  codigo_movimiento: number
  fecha_movimiento: string
  fecha_vencimiento: string | null
  numero_documento: string | null
  monto_bob: number | null
  monto_usd: number | null
  moneda_documento: number
}

export interface DatosMovimiento {
  tipo_movimiento: number
  monto_bob: number | null
  monto_usd: number | null
  fecha_movimiento: string
  numero_documento_pago: string | null
}

/** GET /cxc/catalogos — clientes + FA/ND + monedas + tipos de movimiento. */
export function catalogosCxc(token: string): Promise<CatalogoCxc> {
  return apiRequest<CatalogoCxc>('/cxc/catalogos', { token })
}

/** GET /cxc?busqueda= — documentos con saldo, estado y antigüedad. */
export function listarCxc(token: string, busqueda = ''): Promise<ListadoCxc> {
  const query = busqueda.trim() === '' ? '' : `?busqueda=${encodeURIComponent(busqueda.trim())}`
  return apiRequest<ListadoCxc>(`/cxc${query}`, { token })
}

/** POST /cxc — registrar documento de venta. */
export function crearDocumento(token: string, datos: DatosDocumento): Promise<{ message: string; documento_id: number }> {
  return apiRequest<{ message: string; documento_id: number }>('/cxc', { method: 'POST', token, body: datos })
}

/** PUT /cxc/{id} — editar documento (payload completo). */
export function editarDocumento(token: string, id: number, datos: DatosDocumento): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/cxc/${id}`, { method: 'PUT', token, body: datos })
}

/** DELETE /cxc/{id} — 409 si tiene cobros o ajustes. */
export function eliminarDocumento(token: string, id: number): Promise<string> {
  return apiRequest<{ message: string }>(`/cxc/${id}`, { method: 'DELETE', token }).then((r) => r.message)
}

/** POST /cxc/{id}/transacciones — cobro (2), cargo (1), ajuste USD (3) o BOB (4). */
export function registrarMovimiento(token: string, documentoId: number, datos: DatosMovimiento): Promise<{ message: string; transaccion_id: number }> {
  return apiRequest<{ message: string; transaccion_id: number }>(`/cxc/${documentoId}/transacciones`, {
    method: 'POST',
    token,
    body: datos,
  })
}

/* ------------------------------------------------------------------ */
/* Módulo gestion_ventas y consulta_ventas (misma data, otras rutas)   */
/* ------------------------------------------------------------------ */

export interface FiltrosVentas {
  busqueda?: string
  desde?: string
  hasta?: string
  estado?: '' | 'PENDIENTE' | 'PARCIAL' | 'SALDADO' | 'VENCIDO'
}

function consultaVentas(filtros: FiltrosVentas): string {
  const partes = new URLSearchParams()
  if (filtros.busqueda?.trim()) partes.set('busqueda', filtros.busqueda.trim())
  if (filtros.desde) partes.set('desde', filtros.desde)
  if (filtros.hasta) partes.set('hasta', filtros.hasta)
  if (filtros.estado) partes.set('estado', filtros.estado)
  const query = partes.toString()
  return query ? `?${query}` : ''
}

/** GET /ventas — documentos de venta con saldo, estado y filtros. */
export function listarVentas(token: string, filtros: FiltrosVentas = {}): Promise<ListadoCxc> {
  return apiRequest<ListadoCxc>(`/ventas${consultaVentas(filtros)}`, { token })
}

/** GET /consulta-ventas — consulta de sólo lectura. */
export function consultarVentas(token: string, filtros: FiltrosVentas = {}): Promise<ListadoCxc> {
  return apiRequest<ListadoCxc>(`/consulta-ventas${consultaVentas(filtros)}`, { token })
}

/** GET /ventas/catalogos */
export function catalogosVentas(token: string): Promise<CatalogoCxc> {
  return apiRequest<CatalogoCxc>('/ventas/catalogos', { token })
}

/** POST /ventas */
export function crearVenta(token: string, datos: DatosDocumento): Promise<{ message: string; documento_id: number }> {
  return apiRequest<{ message: string; documento_id: number }>('/ventas', { method: 'POST', token, body: datos })
}

/** PUT /ventas/{id} */
export function editarVenta(token: string, id: number, datos: DatosDocumento): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/ventas/${id}`, { method: 'PUT', token, body: datos })
}

/** DELETE /ventas/{id} */
export function eliminarVenta(token: string, id: number): Promise<string> {
  return apiRequest<{ message: string }>(`/ventas/${id}`, { method: 'DELETE', token }).then((r) => r.message)
}
