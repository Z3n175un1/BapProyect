import { apiRequest } from './http'

/** Módulo contable — datos reales de las tablas y vistas contables. */

export interface CuentaContable {
  cuenta_id: number
  cuenta_padre_id: number | null
  codigo: string
  codigo_padre: string | null
  nombre: string
  descripcion: string | null
  tipo_cuenta: 'ACTIVO' | 'PASIVO' | 'PATRIMONIO' | 'INGRESO' | 'GASTO'
  naturaleza: 'DEUDORA' | 'ACREEDORA'
  nivel: number
  permite_movimientos: boolean
  estado: string
  total_debe: string | number | null
  total_haber: string | number | null
  saldo: string | number | null
}

export interface PlanCuentasRespuesta {
  cuentas: CuentaContable[]
  totales: Record<string, number>
}

export interface LineaDiario {
  empresa_id: number
  comprobante_id: number
  numero_comprobante: string
  tipo_comprobante: string
  fecha_comprobante: string
  glosa_comprobante: string
  periodo_nombre: string
  cuenta_codigo: string
  cuenta_nombre: string
  numero_linea: number
  descripcion_linea: string
  debe: string
  haber: string
}

export interface CuentaMayor {
  empresa_id: number
  cuenta_codigo: string
  cuenta_nombre: string
  tipo_cuenta: string
  naturaleza: string
  total_debe: string
  total_haber: string
  saldo: string
}

export interface LibroRespuesta {
  diario: LineaDiario[]
  mayor: CuentaMayor[]
  libros: Array<{ codigo: string; titulo: string; detalle: string }>
}

export interface PeriodoContable {
  periodo_id: number
  empresa_id: number
  razon_social: string
  nombre: string
  fecha_inicio: string
  fecha_fin: string
  estado: 'ABIERTO' | 'CERRADO'
  fecha_cierre: string | null
}

export interface CuadraturaPeriodo {
  empresa_id: number
  periodo_id: number
  periodo_nombre: string
  periodo_estado: string
  comprobantes_contabilizados: number
  lineas: number
  total_debe: string
  total_haber: string
  cuadratura: string
}

export interface PeriodosRespuesta {
  periodos: PeriodoContable[]
  resumen: { abierto: string | null; cerrados: number }
  cuadratura: CuadraturaPeriodo[]
}

export interface FilaComprobacion {
  cuenta_codigo: string
  cuenta_nombre: string
  naturaleza: string
  total_debe: string
  total_haber: string
  saldo_deudor: string
  saldo_acreedor: string
}

export interface ReportesRespuesta {
  comprobacion: FilaComprobacion[]
  resultados: Array<{ cuenta_codigo: string; cuenta_nombre: string; tipo_cuenta: string; monto: string }>
  general: Array<{ cuenta_codigo: string; cuenta_nombre: string; tipo_cuenta: string; saldo: string }>
  resumen_resultados: { ingresos: number; gastos: number; resultado: number }
  resumen_general: { activo: number; pasivo: number; patrimonio: number }
}

export interface EstadisticasRespuesta {
  serie: Array<{ empresa_id: number; mes: string; ingresos: string; gastos: string; resultado: string }>
  saldos_por_tipo: Array<{ empresa_id: number; tipo_cuenta: string; saldo_total: string }>
  mayores_saldos: Array<{
    empresa_id: number
    cuenta_codigo: string
    cuenta_nombre: string
    tipo_cuenta: string
    volumen: string
    movimientos: number
  }>
  evolucion: Array<{ empresa_id: number; mes: string; total_debe: string; total_haber: string; cuadratura: string }>
  resumen: { ingresos: number; gastos: number; resultado: number }
}

export function listarPlanCuentas(token: string): Promise<PlanCuentasRespuesta> {
  return apiRequest<PlanCuentasRespuesta>('/contabilidad/plan-cuentas', { token })
}

export function crearCuenta(
  token: string,
  datos: {
    codigo: string
    nombre: string
    descripcion?: string | null
    cuenta_padre_id?: number | null
    tipo_cuenta?: string | null
    permite_movimientos?: boolean
  },
): Promise<{ message: string; cuenta_id?: number }> {
  return apiRequest('/contabilidad/plan-cuentas', { token, method: 'POST', body: datos })
}

export function editarCuenta(
  token: string,
  id: number,
  datos: { nombre: string; descripcion?: string | null; estado?: 'ACTIVA' | 'INACTIVA' },
): Promise<{ message: string }> {
  return apiRequest(`/contabilidad/plan-cuentas/${id}`, { token, method: 'PUT', body: datos })
}

export function darDeBajaCuenta(token: string, id: number): Promise<{ message: string }> {
  return apiRequest(`/contabilidad/plan-cuentas/${id}`, { token, method: 'DELETE' })
}

/* ------------------------------------------------------------------ */
/* Configuración de niveles contables (nuevas cuentas)                */
/* ------------------------------------------------------------------ */
export interface ConfiguracionContable {
  empresa_id: number
  niveles: number
  patron: string
  definido: boolean
  actualizado_en: string | null
  patrones: Array<{ niveles: number; patron: string }>
}

export function obtenerConfiguracionContable(token: string): Promise<ConfiguracionContable> {
  return apiRequest<ConfiguracionContable>('/contabilidad/configuracion', { token })
}

export function guardarConfiguracionContable(
  token: string,
  niveles: number,
): Promise<{ message: string; niveles: number; patron: string }> {
  return apiRequest('/contabilidad/configuracion', { token, method: 'PUT', body: { niveles } })
}

export function listarLibro(token: string): Promise<LibroRespuesta> {
  return apiRequest<LibroRespuesta>('/contabilidad/libro', { token })
}

export function listarPeriodos(token: string): Promise<PeriodosRespuesta> {
  return apiRequest<PeriodosRespuesta>('/contabilidad/periodos', { token })
}

export function crearPeriodo(
  token: string,
  datos: { nombre: string; fecha_inicio: string; fecha_fin: string },
): Promise<{ message: string; periodo_id?: number }> {
  return apiRequest('/contabilidad/periodos', { token, method: 'POST', body: datos })
}

export function cerrarPeriodo(token: string, id: number): Promise<{ message: string }> {
  return apiRequest(`/contabilidad/periodos/${id}/cerrar`, { token, method: 'POST' })
}

export interface TipoComprobante {
  tipo_comprobante_id: number
  codigo: string
  nombre: string
}

export interface ComprobanteLista {
  comprobante_id: number
  numero: string
  fecha: string
  glosa: string
  estado: 'BORRADOR' | 'CONTABILIZADO' | 'ANULADO'
  motivo_anulacion: string | null
  tipo_codigo: string
  tipo_nombre: string
  periodo_nombre: string
  usuario: string | null
  total_debe: string
  total_haber: string
}

export interface ComprobantesRespuesta {
  comprobantes: ComprobanteLista[]
  tipos: TipoComprobante[]
  resumen: { total: number; borrador: number; contabilizado: number; anulado: number }
}

export function listarComprobantes(token: string, filtros: FiltrosComprobantes = {}): Promise<ComprobantesRespuesta> {
  const partes = new URLSearchParams()
  if (filtros.modo) partes.set('modo', filtros.modo)
  if (filtros.q?.trim()) partes.set('q', filtros.q.trim())
  if (filtros.cuenta_id) partes.set('cuenta_id', String(filtros.cuenta_id))
  const query = partes.toString()
  return apiRequest<ComprobantesRespuesta>(`/contabilidad/comprobantes${query ? `?${query}` : ''}`, { token })
}

export type ModoBusquedaComprobante = 'palabra' | 'numero' | 'capitulo'

export interface FiltrosComprobantes {
  modo?: ModoBusquedaComprobante
  q?: string
  cuenta_id?: number
}

export interface LineaComprobanteDetalle {
  cuenta_id: number
  codigo: string
  nombre: string
  numero_linea: number
  descripcion: string | null
  debe: string
  haber: string
}

export interface DetalleComprobanteRespuesta {
  comprobante: {
    comprobante_id: number
    numero: string
    fecha: string
    glosa: string
    estado: string
    tipo_comprobante_id: number
    periodo_id: number
    motivo_anulacion: string | null
  }
  descripcion_asiento: string | null
  lineas: LineaComprobanteDetalle[]
}

export function detalleComprobante(token: string, id: number): Promise<DetalleComprobanteRespuesta> {
  return apiRequest<DetalleComprobanteRespuesta>(`/contabilidad/comprobantes/${id}`, { token })
}

export function editarComprobante(
  token: string,
  id: number,
  datos: {
    tipo_comprobante_id: number
    numero: string
    fecha: string
    glosa: string
    descripcion_asiento?: string | null
    lineas: Array<{ cuenta_id: number; numero_linea: number; descripcion?: string | null; debe: number; haber: number }>
  },
): Promise<{ message: string }> {
  return apiRequest(`/contabilidad/comprobantes/${id}`, { token, method: 'PUT', body: datos })
}

export function crearComprobante(
  token: string,
  datos: {
    tipo_comprobante_id: number
    numero: string
    fecha: string
    glosa: string
    descripcion_asiento?: string | null
    lineas: Array<{ cuenta_id: number; numero_linea: number; descripcion?: string | null; debe: number; haber: number }>
  },
): Promise<{ message: string }> {
  return apiRequest('/contabilidad/comprobantes', { token, method: 'POST', body: datos })
}

export function contabilizarComprobante(token: string, id: number): Promise<{ message: string }> {
  return apiRequest(`/contabilidad/comprobantes/${id}/contabilizar`, { token, method: 'POST' })
}

export function anularComprobante(token: string, id: number, motivo: string): Promise<{ message: string }> {
  return apiRequest(`/contabilidad/comprobantes/${id}/anular`, { token, method: 'POST', body: { motivo } })
}

export function listarReportesContables(token: string): Promise<ReportesRespuesta> {
  return apiRequest<ReportesRespuesta>('/contabilidad/reportes', { token })
}

export function listarDescarga(token: string): Promise<ReportesRespuesta> {
  return apiRequest<ReportesRespuesta>('/contabilidad/descarga', { token })
}

export function listarEstadisticas(token: string): Promise<EstadisticasRespuesta> {
  return apiRequest<EstadisticasRespuesta>('/contabilidad/estadisticas', { token })
}
