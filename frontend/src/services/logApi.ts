import { apiRequest } from './http'

/** Módulo log — bitácora unificada de actividad (solo lectura). */

export interface EventoLog {
  id: string | number
  origen: string
  tipo_evento: string
  severidad: 'INFO' | 'ADVERTENCIA' | 'CRITICO'
  descripcion: string | null
  usuario: { nombre: string; correo: string } | null
  direccion_ip: string | null
  agente_usuario: string | null
  creado_en: string
}

export interface ResumenLog {
  total: number
  info: number
  advertencia: number
  critico: number
  por_origen: Array<{ origen: string; total: number }>
  top_tipos: Array<{ tipo: string; total: number }>
}

export interface ListadoLog {
  total: number
  pagina: number
  por_pagina: number
  paginas: number
  eventos: EventoLog[]
  resumen: ResumenLog
  tipos: string[]
  por_dia: Array<{ fecha: string; total: number }>
}

export interface FiltrosLog {
  pagina?: number
  por_pagina?: number
  tipo?: string
  severidad?: string
  desde?: string
  hasta?: string
  busqueda?: string
}

export function listarLog(token: string, filtros: FiltrosLog = {}): Promise<ListadoLog> {
  const params = new URLSearchParams()
  if (filtros.pagina) params.set('pagina', String(filtros.pagina))
  if (filtros.por_pagina) params.set('por_pagina', String(filtros.por_pagina))
  if (filtros.tipo) params.set('tipo', filtros.tipo)
  if (filtros.severidad) params.set('severidad', filtros.severidad)
  if (filtros.desde) params.set('desde', filtros.desde)
  if (filtros.hasta) params.set('hasta', filtros.hasta)
  if (filtros.busqueda?.trim()) params.set('busqueda', filtros.busqueda.trim())
  const query = params.toString() === '' ? '' : `?${params.toString()}`
  return apiRequest<ListadoLog>(`/log${query}`, { token })
}
