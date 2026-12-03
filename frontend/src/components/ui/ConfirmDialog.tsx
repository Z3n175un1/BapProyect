import type { ReactNode } from 'react'
import Icon from './Icon'

interface ConfirmDialogProps {
  titulo: string
  subtitulo?: string
  /** Explicación de la consecuencia (prop o children). */
  mensaje?: ReactNode
  children?: ReactNode
  textoConfirmar?: string
  procesando?: boolean
  onClose: () => void
  onConfirm: () => void
}

/** Confirmación para acciones destructivas: tarjeta centrada sobre fondo
 *  oscuro sólido. Sin capas ni desenfoque. */
export default function ConfirmDialog({
  titulo,
  subtitulo,
  mensaje,
  children,
  textoConfirmar = 'Confirmar',
  procesando = false,
  onClose,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
    >
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl">
        <header className="flex items-center gap-3 rounded-t-2xl bg-red-600 px-6 py-5 text-white">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/30">
            <Icon name="alert-triangle" className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-base font-bold">{titulo}</h3>
            {subtitulo && <p className="text-xs text-red-100">{subtitulo}</p>}
          </div>
        </header>
        <div className="px-6 py-5 text-sm text-navy-700">{children ?? mensaje}</div>
        <footer className="flex justify-end gap-2 rounded-b-2xl border-t border-navy-100 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={procesando}
            className="rounded-xl border border-navy-200 px-4 py-2 text-sm font-semibold text-navy-700 transition-colors hover:bg-navy-50 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={procesando}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
          >
            {procesando && (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-transparent" aria-hidden="true" />
            )}
            {procesando ? 'Procesando…' : textoConfirmar}
          </button>
        </footer>
      </div>
    </div>
  )
}
