/**
 * Assets de la pantalla de pago.
 *
 * Carga automáticamente todo lo que esté en `src/assets/payment/` (png, jpg,
 * jpeg, svg, webp) y lo indexa por nombre normalizado (minúsculas, sin
 * extensión y sin caracteres especiales). Así basta con dejar el logo en la
 * carpeta para que aparezca, sin tocar código.
 *
 * Nombres recomendados:
 *  - visa.svg / mastercard.svg ........ marcas de tarjeta
 *  - card_image.png ................... ilustración de tarjeta (respaldo)
 *  - stripe.svg ....................... logo de Stripe
 *  - pagosnet.svg ..................... logo de PagosNet
 *  - qr.png / qr_code.jpg ............. QR del pago
 */
const modulos = import.meta.glob('../assets/payment/*.{png,jpg,jpeg,svg,webp}', {
  eager: true,
  import: 'default',
}) as Record<string, string>

const mapa: Record<string, string> = {}

for (const [ruta, url] of Object.entries(modulos)) {
  const archivo = ruta.split('/').pop() ?? ''
  const clave = normalizar(archivo.replace(/\.[^.]+$/, ''))
  if (clave) mapa[clave] = url
}

function normalizar(texto: string): string {
  return texto.toLowerCase().replace(/[^a-z0-9]/g, '')
}

/** Devuelve la URL del primer asset que exista entre las claves indicadas. */
export function assetPago(...claves: string[]): string | undefined {
  for (const clave of claves) {
    const encontrado = mapa[normalizar(clave)]
    if (encontrado) return encontrado
  }
  return undefined
}
