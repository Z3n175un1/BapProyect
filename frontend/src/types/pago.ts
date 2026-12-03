/** Tipos compartidos de la pantalla de pago (#/pago). */

export type MetodoPagoId = 'qr' | 'tarjeta' | 'pagosnet' | 'stripe'

export type PasoPago = 'metodos' | 'tarjeta' | 'qr' | 'proximamente'

export interface MetodoPagoConfig {
  id: MetodoPagoId
  label: string
  descripcion: string
  activo: boolean
}

/**
 * Datos del formulario de tarjeta.
 * IMPORTANTE: el número de tarjeta y el CVV solo viven en el estado local del
 * formulario. No se persisten, registran ni envían a un backend propio.
 */
export interface DatosTarjeta {
  nombre: string
  apellidos: string
  numero: string
  vencimiento: string
  cvv: string
  correo: string
  ciudad: string
  direccion: string
  provincia: string
  codigoPostal: string
}

export type CampoObligatorioTarjeta =
  | 'nombre'
  | 'apellidos'
  | 'numero'
  | 'vencimiento'
  | 'cvv'
  | 'correo'

export type ErroresTarjeta = Partial<Record<keyof DatosTarjeta, string>>

export type EstadoVerificacionQR = 'pendiente' | 'aprobado' | 'rechazado'
