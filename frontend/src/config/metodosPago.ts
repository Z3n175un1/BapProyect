import type { MetodoPagoConfig } from '../types/pago'

/**
 * Configuración única de los métodos de pago.
 * Los métodos con `activo: false` no se muestran en la pantalla.
 */
export const METODOS_PAGO = [
  { id: 'qr', label: 'Pago QR', descripcion: 'Escanea desde tu app bancaria', activo: true },
  { id: 'tarjeta', label: 'Tarjeta de crédito', descripcion: 'Ingresa los datos de tu tarjeta', activo: true },
  { id: 'pagosnet', label: 'Pagos net', descripcion: 'Pago en línea en tu banco', activo: true },
  { id: 'stripe', label: 'Stripe', descripcion: 'Pago internacional seguro', activo: true },
] as const satisfies readonly MetodoPagoConfig[]
