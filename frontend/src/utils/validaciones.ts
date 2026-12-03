import type { CampoObligatorioTarjeta, DatosTarjeta, ErroresTarjeta } from '../types/pago'

/** Devuelve solo los dígitos de un texto. */
export function soloDigitos(valor: string): string {
  return valor.replace(/\D/g, '')
}

/** Formatea el número de tarjeta en grupos de 4 (máximo 19 dígitos). */
export function formatearNumeroTarjeta(valor: string): string {
  const digitos = soloDigitos(valor).slice(0, 19)
  return digitos.replace(/(\d{4})(?=\d)/g, '$1 ')
}

/** Formatea el vencimiento como MM/AA mientras se escribe. */
export function formatearVencimiento(valor: string): string {
  const digitos = soloDigitos(valor).slice(0, 4)
  return digitos.length > 2 ? `${digitos.slice(0, 2)}/${digitos.slice(2)}` : digitos
}

export function validarNumeroTarjeta(valor: string): string | null {
  const digitos = soloDigitos(valor)
  if (digitos.length < 13 || digitos.length > 19) return 'Revisa el número de tarjeta'
  return null
}

export function validarVencimiento(valor: string): string | null {
  const coincidencia = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(valor)
  if (!coincidencia) return 'Usa el formato MM/AA'
  const mes = Number(coincidencia[1])
  const anio = 2000 + Number(coincidencia[2])
  const finDeMes = new Date(anio, mes, 1)
  return finDeMes > new Date() ? null : 'La tarjeta está vencida'
}

export function validarCVV(valor: string): string | null {
  return /^\d{3,4}$/.test(valor) ? null : 'El CVV tiene 3 o 4 dígitos'
}

export function validarCorreo(valor: string): string | null {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor) ? null : 'Correo no válido'
}

function validarTextoRequerido(valor: string, mensaje: string): string | null {
  return valor.trim().length >= 2 ? null : mensaje
}

export type ReglaTarjeta = (valor: string) => string | null

/** Reglas de validación de los campos obligatorios de la tarjeta. */
export const REGLAS_TARJETA: Record<CampoObligatorioTarjeta, ReglaTarjeta> = {
  nombre: (valor) => validarTextoRequerido(valor, 'Ingresa el nombre del titular'),
  apellidos: (valor) => validarTextoRequerido(valor, 'Ingresa los apellidos'),
  numero: validarNumeroTarjeta,
  vencimiento: validarVencimiento,
  cvv: validarCVV,
  correo: validarCorreo,
}

/** Valida todos los campos obligatorios y devuelve un mapa de errores. */
export function validarDatosTarjeta(datos: DatosTarjeta): ErroresTarjeta {
  const errores: ErroresTarjeta = {}
  const campos = Object.keys(REGLAS_TARJETA) as CampoObligatorioTarjeta[]
  for (const campo of campos) {
    const error = REGLAS_TARJETA[campo](datos[campo])
    if (error) errores[campo] = error
  }
  return errores
}
