import { apiRequest } from './http'

/** Módulo reportes — reportes de plataforma del SUPER ADMIN. */

export interface EmpresaReporte {
  id: number
  razon_social: string
  nit: string
  suscripcion_estado: string | null
  plan: string | null
  precio: number | null
  moneda: string | null
  vence: string | null
}

export interface ReportePlataforma {
  resumen: {
    empresas: number
    suscripciones_activas: number
    suscripciones_pendientes: number
    suscripciones_prorroga: number
    ingreso_total: number
    ingreso_mes_actual: number
    ingreso_mes_anterior: number
    variacion_mes: number
    ticket_promedio: number
    tasa_aprobacion: number
    pagos_totales: number
    pagos_aprobados: number
    empresas_nuevas_mes: number
  }
  empresas: EmpresaReporte[]
  ingresos_mensuales: Array<{ mes: string; total: number }>
  por_plan: Array<{
    plan_id: number
    plan: string
    precio: number
    moneda: string
    duracion_meses: number
    suscripciones: number
  }>
  ultimos_pagos: Array<{
    pago_id: number
    empresa: string
    plan: string
    monto: number
    moneda: string
    estado: string
    fecha_pago: string | null
    creado_en: string
  }>
  altas_mensuales: Array<{ mes: string; total: number }>
  pagos_por_estado: Array<{ estado: string; total: number; monto: number }>
  pagos_por_metodo: Array<{ metodo: string; total: number }>
  top_empresas: Array<{ empresa: string; pagos: number; total: number }>
}

export function listarReportes(token: string): Promise<ReportePlataforma> {
  return apiRequest<ReportePlataforma>('/reportes', { token })
}
