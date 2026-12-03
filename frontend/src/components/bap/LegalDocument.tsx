import type { ReactNode } from 'react'

type LegalDocumentProps = {
  eyebrow: string
  title: string
  subtitle?: string
  children: ReactNode
}

export default function LegalDocument({ eyebrow, title, subtitle, children }: LegalDocumentProps) {
  return (
    <div className="min-h-screen scroll-smooth bg-slate-950 font-sans antialiased">
      <header className="fixed inset-x-0 top-0 z-40 border-b border-white/10 bg-slate-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <a href="#/landing" className="text-lg font-bold text-white">
            Visual<span className="text-emerald-400">Gas</span>
          </a>
          <a
            href="#/landing"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-300 transition-colors hover:text-white"
          >
            <span aria-hidden="true">←</span> Volver al inicio
          </a>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden bg-slate-950 pb-16 pt-32">
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute -left-32 top-10 h-80 w-80 rounded-full bg-emerald-500/15 blur-3xl" />
            <div className="absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-cyan-500/15 blur-3xl" />
          </div>
          <div className="relative mx-auto max-w-4xl px-6 text-center">
            <p className="text-sm font-semibold uppercase tracking-widest text-emerald-400">{eyebrow}</p>
            <h1 className="mt-3 text-3xl font-bold text-white sm:text-4xl lg:text-5xl">{title}</h1>
            {subtitle && <p className="mt-4 text-slate-400">{subtitle}</p>}
          </div>
        </section>

        <div className="mx-auto max-w-4xl px-6 pb-24">
          <article className="rounded-3xl bg-white p-8 text-slate-600 shadow-2xl shadow-black/40 sm:p-14">
            {children}
          </article>
        </div>
      </main>

      <footer className="border-t border-white/10 bg-slate-950 py-8">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-6 text-sm text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} BAP S.R.L. · VisualGas</p>
          <nav className="flex flex-wrap items-center gap-5">
            <a href="#/legal/terminos" className="transition-colors hover:text-white">Términos y Condiciones</a>
            <a href="#/legal/privacidad" className="transition-colors hover:text-white">Política de Privacidad</a>
            <a href="#/legal/confidencialidad" className="transition-colors hover:text-white">Confidencialidad</a>
          </nav>
        </div>
      </footer>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Bloques reutilizables para el contenido legal                       */
/* ------------------------------------------------------------------ */

export function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="mt-12 first:mt-0">
      <h2 className="border-l-4 border-emerald-500 pl-4 text-xl font-bold text-slate-900">{titulo}</h2>
      <div className="mt-5 space-y-4 leading-relaxed">{children}</div>
    </section>
  )
}

export function Subtitulo({ children }: { children: ReactNode }) {
  return <h3 className="mt-6 font-semibold text-slate-900">{children}</h3>
}

export function Parrafo({ children }: { children: ReactNode }) {
  return <p className="leading-relaxed">{children}</p>
}

export function Lista({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-2 pl-6 marker:text-emerald-600">{children}</ul>
}

export function FichaDatos({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-6 text-sm">{children}</div>
  )
}

export function Firma({ children }: { children: ReactNode }) {
  return <div className="mt-6 space-y-2 border-t border-slate-200 pt-6">{children}</div>
}
