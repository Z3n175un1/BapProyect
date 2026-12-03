import { apiRequest } from './http'

export interface EstadisticasRespuesta {
  generado_en: string
  kpi: {
    empresas: number
    empresas_activas: number
    usuarios: number
    usuarios_activos: number
    suscripciones_activas: number
    suscripciones_pendientes: number
    clientes: number
    documentos: number
    comprobantes: number
    comprobantes_contabilizados: number
    pagos_aprobados: number
    pagos_totales: number
    monto_aprobado: number
    ticket_promedio: number
    tasa_cobro: number
  }
  pagos_por_estado: Record<string, { total: number; monto: number }>
  pagos_por_metodo: Array<{ metodo: string; total: number }>
  ingresos_mensuales: Array<{ mes: string; total: number }>
  comprobantes_por_estado: Record<string, number>
  actividad: Array<{ fecha: string; total: number }>
  eventos_por_tipo: Array<{ tipo: string; severidad: string; total: number }>
  usuarios_por_rol: Array<{ rol: string; total: number }>
  modulos_asignados: Array<{ codigo: string; nombre: string; total: number }>
  cartera: { documentos: number; saldados: number; saldo_bob: number; saldo_usd: number }
}

export function obtenerEstadisticas(token: string): Promise<EstadisticasRespuesta> {
  return apiRequest<EstadisticasRespuesta>('/estadisticas', { token })
}
