import { apiRequest } from './http'

/* Proveedores ------------------------------------------------------- */
export interface Proveedor {
  id: number
  razon_social: string
  nit: string | null
  telefono: string | null
  email: string | null
  direccion: string | null
  activo: boolean
  creado_en: string
}

export interface ListadoProveedores {
  total: number
  resumen: { proveedores: number; activos: number }
  proveedores: Proveedor[]
}

export interface DatosProveedor {
  razon_social: string
  nit: string | null
  telefono: string | null
  email: string | null
  direccion: string | null
}

export function listarProveedores(token: string, busqueda = ''): Promise<ListadoProveedores> {
  const query = busqueda.trim() ? `?busqueda=${encodeURIComponent(busqueda.trim())}` : ''
  return apiRequest<ListadoProveedores>(`/proveedores${query}`, { token })
}

export function crearProveedor(token: string, datos: DatosProveedor): Promise<{ message: string; proveedor_id: number }> {
  return apiRequest('/proveedores', { token, method: 'POST', body: datos })
}

export function editarProveedor(token: string, id: number, datos: DatosProveedor & { activo?: boolean }): Promise<{ message: string }> {
  return apiRequest(`/proveedores/${id}`, { token, method: 'PUT', body: datos })
}

export function desactivarProveedor(token: string, id: number): Promise<{ message: string }> {
  return apiRequest(`/proveedores/${id}`, { token, method: 'DELETE' })
}

/* Compras ----------------------------------------------------------- */
export interface Compra {
  id: number
  proveedor_id: number
  proveedor: string
  fecha: string
  numero_documento: string | null
  tipo: string
  monto_bob: string | null
  monto_usd: string | null
  moneda: number
  estado: string
  observaciones: string | null
}

export interface ListadoCompras {
  total: number
  resumen: { compras: number; total_bob: number; total_usd: number; pendientes: number }
  compras: Compra[]
}

export interface DatosCompra {
  proveedor_id: number
  fecha: string
  numero_documento: string | null
  tipo: string
  monto_bob: number | null
  monto_usd: number | null
  moneda: number
  estado: string
  observaciones: string | null
}

export function listarCompras(token: string, busqueda = ''): Promise<ListadoCompras> {
  const query = busqueda.trim() ? `?busqueda=${encodeURIComponent(busqueda.trim())}` : ''
  return apiRequest<ListadoCompras>(`/compras${query}`, { token })
}

export function crearCompra(token: string, datos: DatosCompra): Promise<{ message: string; compra_id: number }> {
  return apiRequest('/compras', { token, method: 'POST', body: datos })
}

export function editarCompra(token: string, id: number, datos: DatosCompra): Promise<{ message: string }> {
  return apiRequest(`/compras/${id}`, { token, method: 'PUT', body: datos })
}

export function eliminarCompra(token: string, id: number): Promise<{ message: string }> {
  return apiRequest(`/compras/${id}`, { token, method: 'DELETE' })
}

/* Cuentas por pagar ------------------------------------------------- */
export interface CuentaPorPagar {
  id: number
  proveedor_id: number
  proveedor: string
  compra_id: number | null
  fecha: string
  fecha_vencimiento: string | null
  numero_documento: string | null
  monto_bob: string | null
  monto_usd: string | null
  moneda: number
  estado: string
  observaciones: string | null
  pagado: number
  saldo: number
  vencida: boolean
}

export interface ListadoCxp {
  total: number
  resumen: { cuentas: number; pendiente_bob: number; pendiente_usd: number; vencidas: number }
  cuentas: CuentaPorPagar[]
}

export interface DatosCxp {
  proveedor_id: number
  compra_id: number | null
  fecha: string
  fecha_vencimiento: string | null
  numero_documento: string | null
  monto_bob: number | null
  monto_usd: number | null
  moneda: number
  observaciones: string | null
}

export function listarCxp(token: string, busqueda = ''): Promise<ListadoCxp> {
  const query = busqueda.trim() ? `?busqueda=${encodeURIComponent(busqueda.trim())}` : ''
  return apiRequest<ListadoCxp>(`/cuentas-por-pagar${query}`, { token })
}

export function crearCxp(token: string, datos: DatosCxp): Promise<{ message: string; cxp_id: number }> {
  return apiRequest('/cuentas-por-pagar', { token, method: 'POST', body: datos })
}

export function editarCxp(token: string, id: number, datos: DatosCxp): Promise<{ message: string }> {
  return apiRequest(`/cuentas-por-pagar/${id}`, { token, method: 'PUT', body: datos })
}

export function eliminarCxp(token: string, id: number): Promise<{ message: string }> {
  return apiRequest(`/cuentas-por-pagar/${id}`, { token, method: 'DELETE' })
}

export function registrarPagoCxp(
  token: string,
  id: number,
  datos: { fecha: string; monto: number; moneda: number; numero_documento_pago: string | null; observaciones: string | null },
): Promise<{ message: string; pago_id: number }> {
  return apiRequest(`/cuentas-por-pagar/${id}/pagos`, { token, method: 'POST', body: datos })
}

/* Cajas y bancos ---------------------------------------------------- */
export interface CajaBanco {
  id: number
  nombre: string
  tipo: 'CAJA' | 'BANCO'
  moneda: number
  banco: string | null
  numero_cuenta: string | null
  saldo_inicial: string
  activo: boolean
  movimientos: string
  saldo: number
  moneda_descripcion: string
}

export interface ListadoCajas {
  total: number
  resumen: { cajas: number; activas: number; saldo_bob: number; saldo_usd: number }
  cajas: CajaBanco[]
}

export interface DatosCaja {
  nombre: string
  tipo: 'CAJA' | 'BANCO'
  moneda: number
  banco: string | null
  numero_cuenta: string | null
  saldo_inicial: number
  activo?: boolean
}

export interface MovimientoCajaBanco {
  id: number
  tipo: 'INGRESO' | 'EGRESO'
  fecha: string
  monto: string
  concepto: string
  referencia: string | null
  saldo: number
}

export interface ListadoMovimientosCaja {
  caja: { id: number; nombre: string; tipo: string; moneda: number; saldo_inicial: string }
  total: number
  saldo: number
  movimientos: MovimientoCajaBanco[]
}

export function listarCajas(token: string): Promise<ListadoCajas> {
  return apiRequest<ListadoCajas>('/cajas-bancos', { token })
}

export function crearCaja(token: string, datos: DatosCaja): Promise<{ message: string; caja_id: number }> {
  return apiRequest('/cajas-bancos', { token, method: 'POST', body: datos })
}

export function editarCaja(token: string, id: number, datos: DatosCaja): Promise<{ message: string }> {
  return apiRequest(`/cajas-bancos/${id}`, { token, method: 'PUT', body: datos })
}

export function desactivarCaja(token: string, id: number): Promise<{ message: string }> {
  return apiRequest(`/cajas-bancos/${id}`, { token, method: 'DELETE' })
}

export function listarMovimientosCaja(token: string, id: number): Promise<ListadoMovimientosCaja> {
  return apiRequest<ListadoMovimientosCaja>(`/cajas-bancos/${id}/movimientos`, { token })
}

export function crearMovimientoCaja(
  token: string,
  id: number,
  datos: { tipo: 'INGRESO' | 'EGRESO'; fecha: string; monto: number; concepto: string; referencia: string | null },
): Promise<{ message: string; movimiento_id: number }> {
  return apiRequest(`/cajas-bancos/${id}/movimientos`, { token, method: 'POST', body: datos })
}
