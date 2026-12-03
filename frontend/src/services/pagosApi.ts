import type { EstadoVerificacionQR } from '../types/pago'

/**
 * Verificación del pago por QR.
 *
 * MOCK: por ahora siempre devuelve "pendiente". La confirmación real del pago
 * debe venir del backend (webhook del banco o consulta de estado), nunca de un
 * clic del usuario.
 */
export async function verificarPagoQR(id: string): Promise<EstadoVerificacionQR> {
  void id
  await new Promise<void>((resolve) => {
    window.setTimeout(resolve, 900)
  })
  return 'pendiente'
}
