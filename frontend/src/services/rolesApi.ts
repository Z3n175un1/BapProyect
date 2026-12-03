import { apiRequest } from './http'

/** Módulo creacion_roles — roles con matriz de módulos y permisos. */

export interface Rol {
  id: number
  codigo: string
  nombre: string
  descripcion: string
  es_administrador: boolean
  usuarios_count: number
  modulos: number[]
  permisos: number[]
}

export interface ModuloCatalogo {
  id: number
  codigo: string
  nombre: string
  estado: string
}

export interface PermisoCatalogo {
  id: number
  codigo: string
  nombre: string
  descripcion: string | null
  modulo_id: number
  modulo_nombre: string
}

export interface ListadoRoles {
  roles: Rol[]
  modulos: ModuloCatalogo[]
  permisos: PermisoCatalogo[]
}

export interface DatosRol {
  codigo: string
  nombre: string
  descripcion: string
  modulos: number[]
  permisos: number[]
}

export function listarRoles(token: string): Promise<ListadoRoles> {
  return apiRequest<ListadoRoles>('/roles', { token })
}

export function crearRol(token: string, datos: DatosRol): Promise<{ message: string; rol_id: number }> {
  return apiRequest<{ message: string; rol_id: number }>('/roles', { method: 'POST', token, body: datos })
}

export function editarRol(token: string, id: number, datos: DatosRol): Promise<string> {
  return apiRequest<{ message: string }>(`/roles/${id}`, { method: 'PUT', token, body: datos }).then((r) => r.message)
}

export function eliminarRol(token: string, id: number): Promise<string> {
  return apiRequest<{ message: string }>(`/roles/${id}`, { method: 'DELETE', token }).then((r) => r.message)
}
