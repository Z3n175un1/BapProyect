import type { ReactElement } from 'react'
import type { PasoPago } from '../../types/pago'

interface IlustracionPagoProps {
  paso: PasoPago
}

export default function IlustracionPago({ paso }: IlustracionPagoProps) {
  return (
    <div className="relative flex aspect-square w-full max-w-[380px] items-center justify-center">
      <div key={paso} className="absolute inset-0 grid place-items-center motion-safe:animate-fade-up-pago">
        <div className="grid h-full w-full place-items-center motion-safe:animate-float-pago">
          {paso === 'tarjeta' ? <TarjetaDecorativa /> : paso === 'qr' ? <QrDecorativo /> : <PilaTarjetas />}
        </div>
      </div>
    </div>
  )
}

function PilaTarjetas() {
  return (
    <div className="relative h-full w-full">
      <div className="absolute left-[30%] top-[14%] aspect-square w-[42%] rotate-[8deg] rounded-2xl bg-white shadow-2xl shadow-black/50" />
      <div className="absolute left-[18%] top-[40%] grid aspect-square w-[42%] rotate-[-10deg] place-items-center rounded-2xl bg-white shadow-2xl shadow-black/50">
        <PatronQr semilla={11} className="h-[64%] w-[64%]" />
      </div>
      <div className="absolute left-[8%] top-[56%] aspect-[1.6/1] w-[40%] rotate-[-20deg] rounded-2xl bg-gradient-to-br from-[#4f6bff] to-[#1e3a8a] shadow-2xl shadow-black/50" />
      <div className="absolute left-[56%] top-[18%] grid aspect-[1.6/1] w-[36%] rotate-[10deg] place-items-center rounded-2xl bg-[#635bff] text-sm font-extrabold text-white shadow-2xl shadow-black/50">
        stripe
      </div>
    </div>
  )
}

function TarjetaDecorativa() {
  return (
    <div className="relative aspect-[1.6/1] w-[78%] rotate-[-14deg] rounded-2xl bg-gradient-to-br from-[#4f6bff] to-[#1e3a8a] shadow-2xl shadow-black/55">
      <div className="absolute left-[12%] top-[36%] h-[14%] w-[16%] rounded bg-amber-400" />
      <div className="absolute left-[36%] right-[12%] top-[36%] h-[14%] rounded bg-white/85" />
    </div>
  )
}

function QrDecorativo() {
  return (
    <div className="aspect-square w-[68%] rounded-[22px] bg-white p-3.5 shadow-2xl shadow-black/55">
      <PatronQr semilla={23} className="h-full w-full" />
    </div>
  )
}

function PatronQr({ semilla, className }: { semilla: number; className?: string }) {
  const total = 25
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

  return (
    <svg viewBox="0 0 25 25" shapeRendering="crispEdges" className={className} aria-hidden="true">
      {celdas.map((celda, indice) => (
        <rect key={indice} x={celda.x} y={celda.y} width={1} height={1} fill="#020617" />
      ))}
      <Finder x={0} y={0} />
      <Finder x={18} y={0} />
      <Finder x={0} y={18} />
    </svg>
  )
}

function Finder({ x, y }: { x: number; y: number }): ReactElement {
  return (
    <g>
      <rect x={x} y={y} width={7} height={7} fill="#020617" />
      <rect x={x + 1} y={y + 1} width={5} height={5} fill="#ffffff" />
      <rect x={x + 2} y={y + 2} width={3} height={3} fill="#020617" />
    </g>
  )
}
