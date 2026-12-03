import { useState, type ReactElement } from 'react'
import { useCountdown } from '../../hooks/useCountdown'
import { verificarPagoQR } from '../../services/pagosApi'

interface PantallaQRProps {
  qrImageSrc?: string
  qrUrl?: string
  idPago?: string
  onVolver: () => void
  onVerificar?: (id: string) => Promise<void> | void
}

const DURACION_SEGUNDOS = 300
const RADIO_ANILLO = 15
const CIRCUNFERENCIA = 2 * Math.PI * RADIO_ANILLO

type EstadoQR = 'activo' | 'verificando'

export default function PantallaQR({
  qrImageSrc,
  qrUrl,
  idPago = 'demo',
  onVolver,
  onVerificar,
}: PantallaQRProps) {
  const { restante, reiniciar, detener } = useCountdown(DURACION_SEGUNDOS)
  const [estado, setEstado] = useState<EstadoQR>('activo')

  const expirado = restante <= 0
  const verificando = estado === 'verificando'
  const deshabilitado = expirado || verificando
  const bajo = restante <= 60

  const progreso = restante / DURACION_SEGUNDOS
  const dashOffset = CIRCUNFERENCIA * (1 - progreso)
  const minutos = String(Math.floor(restante / 60)).padStart(2, '0')
  const segundos = String(restante % 60).padStart(2, '0')

  const imagenQr = qrImageSrc ?? qrUrl

  const yaPague = async () => {
    if (deshabilitado) return
    detener()
    setEstado('verificando')
    // La confirmación real debe venir del backend (webhook o consulta de estado).
    if (onVerificar) await onVerificar(idPago)
    else await verificarPagoQR(idPago)
  }

  const generarNuevo = () => {
    setEstado('activo')
    reiniciar()
  }

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div className="flex flex-col items-center gap-5 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-7">
        <div className="relative rounded-2xl bg-white p-3.5 shadow-[0_0_0_6px_rgba(52,211,153,0.08)]">
          <div
            className={`grid h-[200px] w-[200px] place-items-center overflow-hidden transition duration-300 ${
              expirado ? 'opacity-35 blur-[6px] grayscale' : ''
            }`}
          >
            {imagenQr ? (
              <img src={imagenQr} alt="Código QR para realizar el pago" className="h-full w-full object-contain" />
            ) : (
              <QRPlaceholder />
            )}
          </div>
          {expirado && (
            <div className="absolute inset-0 grid place-items-center px-4 text-center text-sm font-bold text-slate-900">
              El código expiró
            </div>
          )}
        </div>

        {!imagenQr && (
          <p className="max-w-xs text-center text-[11px] leading-snug text-slate-500">
            Código de demostración, no válido para escanear. El QR real se cargará desde el backend.
          </p>
        )}

        <div className={`flex items-center gap-3 text-sm ${bajo ? 'text-amber-300' : 'text-slate-400'}`} role="timer">
          <svg viewBox="0 0 36 36" aria-hidden="true" className="h-9 w-9 -rotate-90">
            <circle cx="18" cy="18" r={RADIO_ANILLO} className="fill-none stroke-white/10" strokeWidth={3} />
            <circle
              cx="18"
              cy="18"
              r={RADIO_ANILLO}
              className={`fill-none ${bajo ? 'stroke-amber-400' : 'stroke-emerald-400'}`}
              strokeWidth={3}
              strokeLinecap="round"
              strokeDasharray={CIRCUNFERENCIA}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 1s linear, stroke .3s ease' }}
            />
          </svg>
          <span>
            Tiempo restante{' '}
            <strong className="text-base tabular-nums text-white">
              {minutos}:{segundos}
            </strong>
          </span>
        </div>

        <p className="sr-only" aria-live="polite">
          {expirado ? 'El código QR expiró. Genera uno nuevo para continuar.' : ''}
        </p>
      </div>

      <div className="mt-auto flex flex-col-reverse gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onVolver}
          className="inline-flex min-h-11 items-center justify-center rounded-full border-[1.5px] border-white/15 px-6 text-sm font-semibold text-white transition-colors hover:border-white/35"
        >
          Cambiar método
        </button>

        {expirado ? (
          <button
            type="button"
            onClick={generarNuevo}
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 px-7 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition-transform hover:-translate-y-0.5 active:scale-[.98]"
          >
            Generar nuevo código
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void yaPague()}
            disabled={deshabilitado}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 px-7 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition-transform hover:-translate-y-0.5 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
          >
            {verificando && (
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-950/30 border-t-emerald-950"
              />
            )}
            {verificando ? 'Verificando pago…' : 'Ya pagué'}
          </button>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* QR de demostración (estático, NO válido para escanear)              */
/* ------------------------------------------------------------------ */

function celdasQr(semilla: number, total = 25): Array<{ x: number; y: number }> {
  const celdas: Array<{ x: number; y: number }> = []
  let seed = semilla
  const aleatorio = () => {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }
  const reservado = (x: number, y: number) =>
    (x < 8 && y < 8) || (x > total - 9 && y < 8) || (x < 8 && y > total - 9)
  for (let y = 0; y < total; y += 1) {
    for (let x = 0; x < total; x += 1) {
      if (!reservado(x, y) && aleatorio() > 0.52) celdas.push({ x, y })
    }
  }
  return celdas
}

function QrFinder({ x, y }: { x: number; y: number }): ReactElement {
  return (
    <g>
      <rect x={x} y={y} width={7} height={7} fill="#020617" />
      <rect x={x + 1} y={y + 1} width={5} height={5} fill="#ffffff" />
      <rect x={x + 2} y={y + 2} width={3} height={3} fill="#020617" />
    </g>
  )
}

function QRPlaceholder() {
  const celdas = celdasQr(7)
  return (
    <svg
      viewBox="0 0 25 25"
      shapeRendering="crispEdges"
      className="h-full w-full"
      role="img"
      aria-label="Código QR de demostración, no válido para escanear"
    >
      {celdas.map((celda, indice) => (
        <rect key={indice} x={celda.x} y={celda.y} width={1} height={1} fill="#020617" />
      ))}
      <QrFinder x={0} y={0} />
      <QrFinder x={18} y={0} />
      <QrFinder x={0} y={18} />
    </svg>
  )
}
