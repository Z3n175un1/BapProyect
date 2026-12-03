import { useEffect, useState } from 'react'

export interface UseCountdownResult {
  /** Segundos restantes (0 cuando expiró). */
  restante: number
  /** Indica si el temporizador está corriendo. */
  activo: boolean
  /** Reinicia el temporizador a la duración original y lo inicia. */
  reiniciar: () => void
  /** Detiene el temporizador sin reiniciar el valor. */
  detener: () => void
}

/**
 * Temporizador de cuenta regresiva reutilizable.
 * El intervalo se limpia en cada cambio de estado y al desmontar (sin fugas).
 */
export function useCountdown(duracionSegundos: number, autoIniciar = true): UseCountdownResult {
  const [restante, setRestante] = useState(duracionSegundos)
  const [activo, setActivo] = useState(autoIniciar)

  useEffect(() => {
    if (!activo) return
    const id = window.setInterval(() => {
      setRestante((anterior) => (anterior > 0 ? anterior - 1 : 0))
    }, 1000)
    return () => window.clearInterval(id)
  }, [activo])

  useEffect(() => {
    if (activo && restante === 0) setActivo(false)
  }, [activo, restante])

  const reiniciar = () => {
    setRestante(duracionSegundos)
    setActivo(true)
  }

  const detener = () => setActivo(false)

  return { restante, activo, reiniciar, detener }
}
