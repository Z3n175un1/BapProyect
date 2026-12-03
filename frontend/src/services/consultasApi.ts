import { apiRequest } from './http'

/* ------------------------------------------------------------------ */
/* Consulta de actividades                                             */
/* ------------------------------------------------------------------ */
export interface Actividad {
  id: number
  tipo: string
  descripcion: string
  severidad: string
  ip: string | null
  usuario: string | null
  correo: string | null
  fecha: string
}

export interface ListadoActividades {
  total: number
  pagina: number
  por_pagina: number
  resumen: Record<string, number>
  actividades: Actividad[]
}

export interface FiltrosActividades {
  desde?: string
  hasta?: string
  tipo?: string
  severidad?: string
  busqueda?: string
  pagina?: number
}

export function listarActividades(token: string, filtros: FiltrosActividades = {}): Promise<ListadoActividades> {
  const partes = new URLSearchParams()
  for (const [clave, valor] of Object.entries(filtros)) {
    if (valor !== undefined && valor !== '' && valor !== null) partes.set(clave, String(valor))
  }
  const query = partes.toString()
  return apiRequest<ListadoActividades>(`/consulta-actividades${query ? `?${query}` : ''}`, { token })
}

/* ------------------------------------------------------------------ */
/* Consulta de información                                             */
/* ------------------------------------------------------------------ */
export interface DocumentoInfo {
  id: number
  numero_documento: string | null
  codigo: string
  fecha: string
  vencimiento: string | null
  moneda: string
  monto: number
  saldo: number
}

export interface ClienteInfo {
  id: number
  razon_social: string
  tipo_documento: string
  numero_documento: string | null
  tipo_cliente: string
  email: string | null
  telefono: string | null
  direccion: string | null
  saldo_total: number
  documentos: DocumentoInfo[]
}

export interface InformacionRespuesta {
  busqueda: string
  resumen: { clientes: number; documentos: number; saldo_bob: number; saldo_usd: number }
  clientes: ClienteInfo[]
}

export function consultarInformacion(token: string, busqueda: string): Promise<InformacionRespuesta> {
  const query = busqueda.trim() ? `?busqueda=${encodeURIComponent(busqueda.trim())}` : ''
  return apiRequest<InformacionRespuesta>(`/consulta-informacion${query}`, { token })
}

/* ------------------------------------------------------------------ */
/* Consulta de cobros                                                  */
/* ------------------------------------------------------------------ */
export interface CobroItem {
  id: number
  documento_id: number
  numero_documento: string | null
  razon_social: string
  fecha: string
  monto_bob: number | null
  monto_usd: number | null
  numero_documento_pago: string | null
}

export interface ListadoCobrosConsulta {
  total: number
  resumen: { cantidad: number; total_bob: number; total_usd: number }
  cobros: CobroItem[]
}

export interface FiltrosCobros {
  desde?: string
  hasta?: string
  busqueda?: string
}

export function consultarCobros(token: string, filtros: FiltrosCobros = {}): Promise<ListadoCobrosConsulta> {
  const partes = new URLSearchParams()
  if (filtros.desde) partes.set('desde', filtros.desde)
  if (filtros.hasta) partes.set('hasta', filtros.hasta)
  if (filtros.busqueda?.trim()) partes.set('busqueda', filtros.busqueda.trim())
  const query = partes.toString()
  return apiRequest<ListadoCobrosConsulta>(`/consulta-cobros${query ? `?${query}` : ''}`, { token })
}

/* ------------------------------------------------------------------ */
/* Consulta de comprobantes                                           */
/* ------------------------------------------------------------------ */
export interface ComprobanteItem {
  id: number
  numero: string
  fecha: string
  glosa: string
  estado: string
  motivo_anulacion: string | null
  tipo: string
  tipo_codigo: string
  periodo: string | null
  usuario: string | null
}

export interface ListadoComprobantesConsulta {
  total: number
  resumen: Record<string, number>
  comprobantes: ComprobanteItem[]
}

export interface LineaComprobante {
  linea: number
  cuenta_codigo: string
  cuenta_nombre: string
  descripcion: string
  debe: number
  haber: number
}

export interface DetalleComprobanteConsulta {
  comprobante: ComprobanteItem
  lineas: LineaComprobante[]
  totales: { debe: number; haber: number }
}

export interface FiltrosComprobantes {
  desde?: string
  hasta?: string
  estado?: string
  busqueda?: string
}

export function consultarComprobantes(
  token: string,
  filtros: FiltrosComprobantes = {},
): Promise<ListadoComprobantesConsulta> {
  const partes = new URLSearchParams()
  if (filtros.desde) partes.set('desde', filtros.desde)
  if (filtros.hasta) partes.set('hasta', filtros.hasta)
  if (filtros.estado) partes.set('estado', filtros.estado)
  if (filtros.busqueda?.trim()) partes.set('busqueda', filtros.busqueda.trim())
  const query = partes.toString()
  return apiRequest<ListadoComprobantesConsulta>(`/consulta-comprobantes${query ? `?${query}` : ''}`, { token })
}

export function detalleComprobanteConsulta(token: string, id: number): Promise<DetalleComprobanteConsulta> {
  return apiRequest<DetalleComprobanteConsulta>(`/consulta-comprobantes/${id}`, { token })
}

/* ------------------------------------------------------------------ */
/* Registro de operaciones autorizadas                                 */
/* ------------------------------------------------------------------ */
export interface OperacionAutorizada {
  id: number
  fecha: string
  tipo_operacion: string
  referencia: string | null
  descripcion: string
  monto: number | null
  moneda: number | null
  moneda_descripcion: string | null
  autorizado_por: string
}

export interface ListadoOperaciones {
  total: number
  resumen: { total_bob: number; total_usd: number }
  operaciones: OperacionAutorizada[]
}

export interface DatosOperacion {
  fecha: string
  tipo_operacion: string
  referencia: string | null
  descripcion: string
  monto: number | null
  moneda: number | null
  autorizado_por: string
}

export function listarOperaciones(token: string, filtros: { desde?: string; hasta?: string; busqueda?: string } = {}): Promise<ListadoOperaciones> {
  const partes = new URLSearchParams()
  if (filtros.desde) partes.set('desde', filtros.desde)
  if (filtros.hasta) partes.set('hasta', filtros.hasta)
  if (filtros.busqueda?.trim()) partes.set('busqueda', filtros.busqueda.trim())
  const query = partes.toString()
  return apiRequest<ListadoOperaciones>(`/operaciones-autorizadas${query ? `?${query}` : ''}`, { token })
}

export function registrarOperacion(token: string, datos: DatosOperacion): Promise<{ message: string; operacion_id: number }> {
  return apiRequest<{ message: string; operacion_id: number }>('/operaciones-autorizadas', {
    method: 'POST',
    token,
    body: datos,
  })
}
