import { API_BASE_URL, apiRequest } from './http'

/**
 * FASE 4 — registro público (landing → register → pago con comprobante)
 * y endpoints del módulo `suscripcion` para SUPERVISOR / SUPER ADMIN.
 */

export interface PlanPublico {
  plan_id: number
  codigo: string
  nombre: string
  periodicidad: string
  duracion_meses: number
  precio: number
  moneda: string
  descripcion: string | null
}

export interface DatosPlanes {
  planes: PlanPublico[]
  pago: { whatsapp: string; instrucciones: string }
}

export interface SolicitudRegistro {
  suscripcion_id: number
  pago_id: number
  plan: string
  monto: number
  moneda: string
}

export interface DatosRegistro {
  cuenta: {
    nombre: string
    apellidos: string
    correo: string
    contrasena: string
    confirmacion: string
  }
  empresa: { razon_social: string; nit: string; telefono: string; direccion: string }
  acuerdos: { eula: boolean; privacidad: boolean; acuerdo: boolean }
  pago: {
    plan_id: number
    comprobante_base64: string
    nombre_archivo: string
  }
}

/** GET /registrarse/planes — público. */
export function obtenerPlanes(): Promise<DatosPlanes> {
  return apiRequest<DatosPlanes>('/registrarse/planes')
}

/** POST /registrarse — público: crea cuenta inactiva + pago pendiente. */
export function registrarse(datos: DatosRegistro): Promise<{ message: string; solicitud: SolicitudRegistro }> {
  return apiRequest<{ message: string; solicitud: SolicitudRegistro }>('/registrarse', {
    method: 'POST',
    body: datos,
  })
}

/* ================= Módulo suscripcion (autenticado) ================= */

export interface SuscripcionAdmin {
  suscripcion_id: number
  empresa_id: number
  razon_social: string
  nit: string
  plan_id: number
  plan: string
  plan_nombre: string
  precio: number
  moneda: string
  estado: string
  fecha_inicio: string | null
  fecha_vencimiento: string | null
  creado_en: string
  titular: {
    usuario_id: number
    nombre_completo: string
    correo: string
    usuario_activo: boolean
  } | null
  pago_pendiente: {
    pago_id: number
    monto: number
    moneda: string
    metodo_pago: string | null
    tiene_comprobante: boolean
  } | null
}

export interface SuscripcionPropia {
  suscripcion_id: number
  empresa_id: number
  razon_social: string
  plan: string
  plan_nombre: string
  precio: number
  moneda: string
  duracion_meses: number
  estado: string
  fecha_inicio: string | null
  fecha_vencimiento: string | null
  creado_en: string
}

export interface PagoSuscripcion {
  pago_id: number
  monto: number
  moneda: string
  estado: string
  metodo_pago: string | null
  fecha_pago: string | null
  creado_en: string
  tiene_comprobante: boolean
}

export interface ListadoSuscripcionesAdmin {
  ambito: 'TODAS'
  suscripciones: SuscripcionAdmin[]
}

export interface ListadoSuscripcionesPropia {
  ambito: 'PROPIA'
  suscripcion: SuscripcionPropia | null
  pagos: PagoSuscripcion[]
  resumen: {
    plan: string
    plan_nombre: string
    precio: number
    moneda: string
    estado: string
    vencimiento: string | null
    vigente: boolean
  } | null
}

/** GET /suscripciones — admin: todas · supervisor: la propia. */
export function listarSuscripciones(token: string): Promise<ListadoSuscripcionesAdmin | ListadoSuscripcionesPropia> {
  return apiRequest<ListadoSuscripcionesAdmin | ListadoSuscripcionesPropia>('/suscripciones', { token })
}

/** GET /suscripciones/pagos/{id}/comprobante — descarga del archivo. */
export async function descargarComprobante(token: string, pagoId: number): Promise<void> {
  let respuesta: Response
  try {
    respuesta = await fetch(`${API_BASE_URL}/suscripciones/pagos/${pagoId}/comprobante`, {
      headers: { Accept: '*/*', Authorization: `Bearer ${token}` },
    })
  } catch {
    throw new Error('No se pudo conectar con el servidor. Verifica tu conexión.')
  }
  if (!respuesta.ok) {
    throw new Error(respuesta.status === 404 ? 'Comprobante no disponible.' : `Error ${respuesta.status}`)
  }
  const blob = await respuesta.blob()
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = `comprobante_pago_${pagoId}`
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  URL.revokeObjectURL(url)
}

/** POST /suscripciones/pagos/{id}/confirmar — SUPER ADMIN. */
export function confirmarPago(token: string, pagoId: number): Promise<string> {
  return apiRequest<{ message: string }>(`/suscripciones/pagos/${pagoId}/confirmar`, {
    method: 'POST',
    token,
    body: {},
  }).then((r) => r.message)
}

/** POST /suscripciones/pagos/{id}/rechazar — SUPER ADMIN. */
export function rechazarPago(token: string, pagoId: number, motivo: string): Promise<string> {
  return apiRequest<{ message: string }>(`/suscripciones/pagos/${pagoId}/rechazar`, {
    method: 'POST',
    token,
    body: { motivo },
  }).then((r) => r.message)
}
