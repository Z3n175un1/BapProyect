import type { FormEvent, ReactNode } from 'react'
import Icon from './Icon'

type Ancho = 'sm' | 'md' | 'lg' | 'xl'

const ANCHOS: Record<Ancho, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-xl',
  xl: 'max-w-2xl',
}

interface FormDrawerProps {
  titulo: string
  subtitulo?: string
  textoEnviar: string
  enviando?: boolean
  onClose: () => void
  onSubmit: (e: FormEvent<HTMLFormElement>) => void
  ancho?: Ancho
  children: ReactNode
}

/**
 * Formulario de módulo: panel blanco anclado a la derecha a pantalla
 * completa, encima del contenido. Un solo elemento, fondo sólido.
 */
export default function FormDrawer({
  titulo,
  subtitulo,
  textoEnviar,
  enviando = false,
  onClose,
  onSubmit,
  ancho = 'md',
  children,
}: FormDrawerProps) {
  return (
    <form
      onSubmit={onSubmit}
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
      className={`fixed right-0 top-0 z-50 flex max-h-dvh w-full flex-col bg-white shadow-2xl outline-none ${ANCHOS[ancho]} animate-slide-in-right`}
    >
      <header className="flex shrink-0 items-center justify-between gap-4 bg-navy-900 px-6 py-5 text-white">
        <div className="min-w-0">
          <h3 className="text-base font-bold">{titulo}</h3>
          {subtitulo && <p className="mt-0.5 truncate text-xs text-navy-200">{subtitulo}</p>}
        </div>
        <button
          type="button"
          onClick={() => !enviando && onClose()}
          aria-label="Cerrar formulario"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-navy-300 transition-colors hover:bg-white/10 hover:text-white"
        >
          <Icon name="x" className="h-5 w-5" />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">{children}</div>

      <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-navy-100 px-6 py-4">
        <button
          type="button"
          onClick={onClose}
          disabled={enviando}
          className="rounded-xl border border-navy-200 px-4 py-2 text-sm font-semibold text-navy-700 transition-colors hover:bg-navy-50 disabled:opacity-50"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={enviando}
          className="inline-flex items-center gap-2 rounded-xl bg-pineapple-400 px-5 py-2 text-sm font-bold text-navy-950 transition-colors hover:bg-pineapple-500 disabled:opacity-60"
        >
          {enviando && (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-navy-950/40 border-t-transparent" aria-hidden="true" />
          )}
          {enviando ? 'Guardando…' : textoEnviar}
        </button>
      </footer>
    </form>
  )
}
