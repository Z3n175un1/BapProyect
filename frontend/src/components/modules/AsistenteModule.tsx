import type { ModuleLink } from '../../types/dashboard'

/** Panel del Asistente — funcionalidad programada para 2028. */
export default function AsistenteModule({ module }: { module: ModuleLink }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center animate-blurred-fade-in">
      <div className="w-full max-w-md rounded-3xl bg-white p-10 text-center shadow-sm ring-1 ring-navy-100">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-navy-900 text-pineapple-400">
          <IconBot />
        </span>
        <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.3em] text-pineapple-600">En camino</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-navy-950">COMING SOON 2028</h1>
        <p className="mt-4 text-sm leading-relaxed text-navy-500">
          El asistente inteligente para consultas contables en lenguaje natural
          está en desarrollo. {module.description}
        </p>
      </div>
    </div>
  )
}

function IconBot() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-8 w-8" aria-hidden="true">
      <rect x="4" y="8" width="16" height="12" rx="3" />
      <path d="M12 8V4M12 4a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />
      <circle cx="9" cy="14" r="0.4" fill="currentColor" />
      <circle cx="15" cy="14" r="0.4" fill="currentColor" />
      <path d="M9 17.5h6" />
    </svg>
  )
}
