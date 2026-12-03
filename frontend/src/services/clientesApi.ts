import { apiRequest } from './http'

/**
 * FASE 3 — endpoints del módulo `gestion_clientes` (cuentas por cobrar):
 * CRUD de clientes con catálogos servidos por el backend (tipos de
 * documento y de cliente). La unicidad (tipo, número) responde 409.
 */

export interface ClienteItem {
  id: number
  razon_social: string
  tipo_documento_id: number
  tipo_documento: string
  numero_documento: string
  tipo_cliente_id: number
  tipo_cliente: string
  direccion: string | null
  email: string | null
  telefono_1: string | null
  telefono_2: string | null
}

export interface ListadoClientes {
  total: number
  clientes: ClienteItem[]
}

export interface CatalogoItem {
  id: number
  descripcion: string
}

export interface CatalogosClientes {
  tipos_documento: CatalogoItem[]
  tipos_cliente: CatalogoItem[]
}

export interface DatosCliente {
  razon_social: string
  tipo_documento_id: number
  numero_documento: string
  tipo_cliente_id: number
  direccion?: string | null
  email?: string | null
  telefono_1?: string | null
  telefono_2?: string | null
}

/** GET /clientes — listado con búsqueda server-side. */
export async function listarClientes(token: string, busqueda?: string): Promise<ListadoClientes> {
  const ruta = busqueda && busqueda.trim()
    ? `/clientes?busqueda=${encodeURIComponent(busqueda.trim())}`
    : '/clientes'
  return apiRequest<ListadoClientes>(ruta, { token })
}

/** GET /clientes/catalogos — tipos de documento y de cliente. */
export async function obtenerCatalogosClientes(token: string): Promise<CatalogosClientes> {
  return apiRequest<CatalogosClientes>('/clientes/catalogos', { token })
}

/** POST /clientes — alta de cliente (201, duplicado → 409). */
export function crearCliente(token: string, datos: DatosCliente): Promise<ClienteItem> {
  return apiRequest<{ cliente: ClienteItem }>('/clientes', {
    method: 'POST',
    token,
    body: datos,
  }).then((r) => r.cliente)
}

/** PUT /clientes/{id} — edición completa (el backend revalida todo). */
export function editarCliente(token: string, id: number, datos: DatosCliente): Promise<ClienteItem> {
  return apiRequest<{ cliente: ClienteItem }>(`/clientes/${id}`, {
    method: 'PUT',
    token,
    body: datos,
  }).then((r) => r.cliente)
}

/** DELETE /clientes/{id} — baja del cliente. */
export function eliminarCliente(token: string, id: number): Promise<string> {
  return apiRequest<{ message: string }>(`/clientes/${id}`, {
    method: 'DELETE',
    token,
  }).then((r) => r.message)
}
