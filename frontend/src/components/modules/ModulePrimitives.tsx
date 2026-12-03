import type { ReactNode } from 'react'
import Icon, { type IconName } from '../ui/Icon'

export const bs = (n: number, moneda = 'BOB') =>
  `${moneda === 'USD' ? '$' : 'Bs'} ${n.toLocaleString('es-BO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`

export function Kpi({
  titulo,
  valor,
  icono,
  detalle,
}: {
  titulo: string
  valor: string
  icono: IconName
  detalle?: string
}) {
  return (
    <article className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-navy-100">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-widest text-navy-400">{titulo}</p>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-600 ring-1 ring-navy-100">
          <Icon name={icono} className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 text-xl font-bold tracking-tight text-navy-950">{valor}</p>
      {detalle && <p className="mt-0.5 truncate text-xs text-navy-400">{detalle}</p>}
    </article>
  )
}

export function Banner({ tipo, children }: { tipo: 'error' | 'ok'; children: ReactNode }) {
  const ok = tipo === 'ok'
  return (
    <div
      role={ok ? 'status' : 'alert'}
      className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${
        ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-700'
      }`}
    >
      <Icon name={ok ? 'check-circle' : 'alert-triangle'} className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function Panel({
  titulo,
  extra,
  children,
}: {
  titulo: string
  extra?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="rounded-2xl bg-white shadow-sm ring-1 ring-navy-100">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-100 px-5 py-4">
        <h2 className="text-xs font-bold uppercase tracking-widest text-navy-500">{titulo}</h2>
        {extra}
      </header>
      {children}
    </section>
  )
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div className="flex w-full items-center justify-center gap-3 py-14 text-sm font-medium text-navy-400">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
      {texto}
    </div>
  )
}

export function Vacio({ texto }: { texto: string }) {
  return <p className="py-14 text-center text-sm text-navy-500">{texto}</p>
}

export function EstadoBadge({ estado }: { estado: string }) {
  const estilos: Record<string, string> = {
    SALDADO: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    CONTABILIZADO: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    PARCIAL: 'bg-pineapple-50 text-pineapple-700 ring-pineapple-200',
    PENDIENTE: 'bg-pineapple-50 text-pineapple-700 ring-pineapple-200',
    BORRADOR: 'bg-navy-50 text-navy-600 ring-navy-200',
    ANULADO: 'bg-red-50 text-red-600 ring-red-200',
    CRITICO: 'bg-red-50 text-red-600 ring-red-200',
    ADVERTENCIA: 'bg-pineapple-50 text-pineapple-700 ring-pineapple-200',
    INFO: 'bg-navy-50 text-navy-600 ring-navy-200',
  }
  const clase = estilos[estado] ?? 'bg-navy-50 text-navy-600 ring-navy-200'
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${clase}`}>
      {estado}
    </span>
  )
}

export const inputClase =
  'w-full rounded-lg border border-navy-200 px-3 py-1.5 text-sm text-navy-900 placeholder:text-navy-300 focus:border-pineapple-400 focus:outline-none focus:ring-2 focus:ring-pineapple-200'

export const labelClase = 'text-xs font-bold uppercase tracking-widest text-navy-500'
