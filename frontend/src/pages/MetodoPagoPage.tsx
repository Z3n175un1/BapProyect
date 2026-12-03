import { useState } from 'react'
import Icon from '../components/ui/Icon'
import { METODOS_PAGO } from '../config/metodosPago'
import { assetPago } from '../utils/paymentAssets'
import type { DatosTarjeta, MetodoPagoId, PasoPago } from '../types/pago'
import { verificarPagoQR } from '../services/pagosApi'
import MetodoSelector from '../components/pago/MetodoSelector'
import FormularioTarjeta from '../components/pago/FormularioTarjeta'
import PantallaQR from '../components/pago/PantallaQR'

export interface MetodoPagoPageProps {
  montoBs?: number
  concepto?: string
  qrImageSrc?: string
  qrUrl?: string
  idPago?: string
  onVolver?: () => void
  onPagoExitoso?: (metodo: MetodoPagoId, datos?: DatosTarjeta) => Promise<void> | void
  onVerificarPagoQR?: (id: string) => Promise<void> | void
}

const TITULOS: Record<PasoPago, { titulo: string; subtitulo: string }> = {
  metodos: {
    titulo: 'Método de pago',
    subtitulo: 'Elige la forma de pago que mejor se adapte a tu empresa.',
  },
  tarjeta: {
    titulo: 'Datos de la tarjeta',
    subtitulo: 'Llena tus datos correctamente y con cuidado.',
  },
  qr: {
    titulo: 'Pago con QR',
    subtitulo: 'Escanea el código desde tu app bancaria.',
  },
  proximamente: {
    titulo: 'Próximamente',
    subtitulo: 'Este método de pago estará disponible en breve.',
  },
}

const VOLVER_POR_DEFECTO = () => {
  if (window.history.length > 1) window.history.back()
}

const claseBotonSecundario =
  'inline-flex min-h-11 items-center justify-center rounded-full border border-white/15 px-6 text-sm font-semibold text-white transition-colors hover:bg-white/5'

const claseBotonPrincipal =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 px-6 text-sm font-semibold text-slate-950 shadow-lg transition-transform hover:-translate-y-0.5 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none'

export default function MetodoPagoPage({
  montoBs = 0,
  concepto = 'Suscripción VisualGas',
  qrImageSrc,
  qrUrl,
  idPago = 'demo',
  onVolver = VOLVER_POR_DEFECTO,
  onPagoExitoso,
  onVerificarPagoQR,
}: MetodoPagoPageProps) {
  const [paso, setPaso] = useState<PasoPago>('metodos')
  const [metodo, setMetodo] = useState<MetodoPagoId | null>(null)

  const totalTexto =
    Number.isFinite(montoBs) && montoBs > 0
      ? `Bs. ${montoBs.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : '~~ Bs.'
  const metodoConfig = METODOS_PAGO.find((item) => item.id === metodo)
  const qrFinal = qrImageSrc ?? qrUrl ?? assetPago('qr_parapago', 'qr', 'qr_code')

  /* La ilustración lateral solo acompaña al formulario de tarjeta y al QR,
     no a la selección de método. */
  const conIlustracion = paso === 'tarjeta' || paso === 'qr'

  const imagenReferencia =
    paso === 'tarjeta' ? assetPago('card_image', 'tarjeta', 'card') : assetPago('qr_code', 'qr', 'qr_parapago')
  const altReferencia = paso === 'tarjeta' ? 'Tarjeta de crédito' : 'Código QR para realizar el pago'

  const continuar = () => {
    if (!metodo) return
    if (metodo === 'tarjeta') setPaso('tarjeta')
    else if (metodo === 'qr') setPaso('qr')
    else setPaso('proximamente')
  }

  const volverAMetodos = () => setPaso('metodos')

  const pagarTarjeta = (datos: DatosTarjeta) => {
    /*
     * SEGURIDAD: los datos de la tarjeta viven solo en el estado local del formulario.
     * No se persisten ni se envían a nuestra API. Sustituir por Stripe Elements.
     */
    void onPagoExitoso?.('tarjeta', datos)
  }

  const verificarQR = async (id: string) => {
    if (onVerificarPagoQR) await onVerificarPagoQR(id)
    else await verificarPagoQR(id)
  }

  const encabezado = TITULOS[paso]

  const contenido = (
    <>
      <div
        className={`flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 ${
          conIlustracion ? 'min-[860px]:hidden' : ''
        }`}
      >
        <div className="min-w-0">
          <p className="truncate text-xs text-slate-500">{concepto}</p>
          <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Total a pagar</p>
        </div>
        <strong className="shrink-0 text-2xl font-bold text-white">{totalTexto}</strong>
      </div>

      {paso === 'metodos' && (
        <>
          <MetodoSelector metodos={METODOS_PAGO} seleccionado={metodo} onSeleccionar={setMetodo} />
          <p className="text-xs text-slate-400" aria-live="polite">
            {metodoConfig ? `Método seleccionado: ${metodoConfig.label}` : 'Selecciona un método para continuar.'}
          </p>
          <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-6">
            <button type="button" onClick={onVolver} className={claseBotonSecundario}>
              Volver
            </button>
            <button type="button" onClick={continuar} disabled={!metodo} className={claseBotonPrincipal}>
              Continuar
            </button>
          </div>
        </>
      )}

      {paso === 'tarjeta' && <FormularioTarjeta onVolver={volverAMetodos} onPagar={pagarTarjeta} />}

      {paso === 'qr' && (
        <PantallaQR
          qrImageSrc={qrFinal}
          idPago={idPago}
          onVolver={volverAMetodos}
          onVerificar={verificarQR}
        />
      )}

      {paso === 'proximamente' && (
        <>
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-white/15 px-5 py-10 text-center">
            <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-emerald-300 ring-1 ring-emerald-400/30">
              Próximamente
            </span>
            <p className="max-w-sm text-sm leading-relaxed text-slate-400">
              La integración con {metodoConfig?.label ?? 'este método'} estará disponible pronto. Mientras tanto, elige
              otro método de pago.
            </p>
          </div>
          <div className="flex justify-end border-t border-white/10 pt-6">
            <button type="button" onClick={volverAMetodos} className={claseBotonSecundario}>
              Volver a métodos
            </button>
          </div>
        </>
      )}
    </>
  )

  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-950 px-4 py-12 text-slate-100">
      <div className={`mx-auto w-full ${conIlustracion ? 'max-w-5xl' : 'max-w-2xl'}`}>
        <button
          type="button"
          onClick={onVolver}
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-400 transition-colors hover:text-white"
        >
          <Icon name="arrow-right" className="h-4 w-4 rotate-180" />
          Volver
        </button>

        <div className="animate-fade-in-up overflow-hidden rounded-3xl border border-white/10 bg-slate-900/60 shadow-2xl">
          <header className="bg-gradient-to-r from-emerald-400/10 to-cyan-400/10 px-8 py-6">
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">Pago seguro</p>
            <h1 className="mt-1 text-2xl font-bold text-white">{encabezado.titulo}</h1>
            <p className="mt-1 text-sm text-slate-400">{encabezado.subtitulo}</p>
          </header>

          {conIlustracion ? (
            <div className="grid min-[860px]:grid-cols-[1fr_0.9fr]">
              <div className="order-2 space-y-6 px-6 py-8 sm:px-8 min-[860px]:order-1">{contenido}</div>
              <aside className="order-1 hidden flex-col items-center justify-center gap-6 border-b border-white/10 bg-gradient-to-br from-emerald-400/[0.06] to-cyan-400/[0.04] p-8 min-[860px]:order-2 min-[860px]:flex min-[860px]:border-b-0 min-[860px]:border-l">
                {imagenReferencia &&
                  (paso === 'tarjeta' ? (
                    <img
                      src={imagenReferencia}
                      alt={altReferencia}
                      className="h-[440px] w-full object-contain drop-shadow-2xl"
                    />
                  ) : (
                    <div className="w-full max-w-[420px] overflow-hidden rounded-2xl border border-white/10 bg-white p-3 shadow-2xl shadow-black/40">
                      <img src={imagenReferencia} alt={altReferencia} className="h-[420px] w-full object-contain" />
                    </div>
                  ))}
                <div className="w-full max-w-[420px] rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 text-center">
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Subtotal</p>
                  <p className="mt-1 text-2xl font-bold text-white">{totalTexto}</p>
                </div>
              </aside>
            </div>
          ) : (
            <div className="space-y-6 px-6 py-8 sm:px-8">{contenido}</div>
          )}
        </div>
      </div>
    </main>
  )
}
