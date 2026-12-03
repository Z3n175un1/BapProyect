import { apiRequest } from './http'

/** Dashboard del inicio — indicadores REALES según el rol del usuario. */

export interface DashboardRespuesta {
  rol: 'ADMINISTRADOR' | 'CONTADOR' | 'OPERADOR'
  kpi: Record<string, number | string | null>
  serie: Array<{ mes: string; valor: number }>
  actividad: Array<{
    tipo: string
    titulo: string
    detalle: string
    fecha: string
  }>
}

export function obtenerDashboard(token: string): Promise<DashboardRespuesta> {
  return apiRequest<DashboardRespuesta>('/dashboard', { token })
}
