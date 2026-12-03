import { apiRequest } from './http'

/**
 * Módulo "Ganancias del mes" (ADMINISTRADOR) — ingresos REALES de la
 * plataforma: pagos de suscripción aprobados + precios de referencia.
 */

export type MovimientoGanancia = {
  hora: string
  fecha: string
  concepto: string
  origen: string
  estado: 'aprobado' | 'pendiente' | 'rechazado' | string
  monto: number
  moneda: string
}

export type PuntoSerieGanancia = {
  mes: string
  etiqueta: string
  valor: number
}

export type GananciasRespuesta = {
  fecha: string
  mes: string
  kpi: {
    ingresos_hoy: number
    ingresos_ayer: number
    ingresos_mes: number
    ingresos_mes_anterior: number
    ingreso_total: number
    pagos_hoy_aprobados: number
    pagos_hoy_pendientes: number
    pagos_hoy_rechazados: number
    pagos_mes_totales: number
    pagos_mes_aprobados: number
    pagos_mes_pendientes: number
    pagos_mes_rechazados: number
    ticket_promedio_mes: number
    pagos_pendientes: number
  }
  serie: PuntoSerieGanancia[]
  movimientos_del_mes: boolean
  movimientos: MovimientoGanancia[]
  precios: {
    mensual: number
    anual: number
  }
}

export function obtenerGananciasDelMes(token: string): Promise<GananciasRespuesta> {
  return apiRequest<GananciasRespuesta>('/ganancias-del-dia', { token })
}
