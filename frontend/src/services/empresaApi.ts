import { apiRequest } from './http'

export interface Empresa {
  id: number
  razon_social: string
  nit: string
  activo: boolean
  telefono: string | null
  correo: string | null
  direccion: string | null
  pais: string | null
  departamento: string | null
  ciudad: string | null
  zona: string | null
  creado_en: string
  actualizado_en: string
}

export interface DatosEmpresa {
  razon_social: string
  telefono: string | null
  correo: string | null
  direccion: string | null
  pais: string | null
  departamento: string | null
  ciudad: string | null
  zona: string | null
}

export function obtenerEmpresa(token: string): Promise<{ empresa: Empresa }> {
  return apiRequest<{ empresa: Empresa }>('/empresa', { token })
}

export function actualizarEmpresa(token: string, datos: DatosEmpresa): Promise<{ message: string }> {
  return apiRequest('/empresa', { token, method: 'PUT', body: datos })
}
