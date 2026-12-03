import { assetPago } from '../../utils/paymentAssets'
import type { MetodoPagoConfig, MetodoPagoId } from '../../types/pago'

interface MetodoSelectorProps {
  metodos: readonly MetodoPagoConfig[]
  seleccionado: MetodoPagoId | null
  onSeleccionar: (id: MetodoPagoId) => void
}

const RESPALDO: Record<MetodoPagoId, { texto: string; clase: string }> = {
  qr: { texto: 'QR', clase: 'bg-white text-slate-900' },
  tarjeta: { texto: 'VISA', clase: 'bg-gradient-to-br from-blue-600 to-blue-900 text-white' },
  pagosnet: { texto: 'PN', clase: 'bg-white text-emerald-700' },
  stripe: { texto: 'S', clase: 'bg-[#635bff] text-white' },
}

const CLAVES_LOGO: Record<MetodoPagoId, string[]> = {
  qr: ['qr_parapago', 'qr', 'qr_code'],
  tarjeta: ['card_image', 'tarjeta', 'card'],
  pagosnet: ['pagosnet', 'pagos net'],
  stripe: ['stripe'],
}

export default function MetodoSelector({ metodos, seleccionado, onSeleccionar }: MetodoSelectorProps) {
  const visibles = metodos.filter((metodo) => metodo.activo)

  return (
    <fieldset className="min-w-0 border-0 p-0">
      <legend className="mb-3 text-xs font-bold uppercase tracking-widest text-slate-400">Métodos disponibles</legend>
      <div className="grid grid-cols-2 gap-3">
        {visibles.map((metodo) => (
          <label key={metodo.id} className="relative block cursor-pointer">
            <input
              type="radio"
              name="metodo-pago"
              value={metodo.id}
              checked={seleccionado === metodo.id}
              onChange={() => onSeleccionar(metodo.id)}
              className="peer sr-only"
            />
            <span className="flex h-full min-h-[168px] flex-col gap-2 rounded-2xl border-[1.5px] border-white/10 bg-white/[0.03] p-4 transition duration-200 peer-checked:border-emerald-400/60 peer-checked:bg-emerald-400/10 peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-400/40 hover:-translate-y-0.5 hover:border-white/25 active:scale-[.98]">
              <IconoMetodo id={metodo.id} label={metodo.label} />
              <span className="text-[15px] font-semibold text-white">{metodo.label}</span>
              <span className="text-xs leading-snug text-slate-400">{metodo.descripcion}</span>
            </span>
            <span
              aria-hidden="true"
              className="absolute right-3 top-3 grid h-[22px] w-[22px] place-items-center rounded-full border-[1.5px] border-white/15 text-xs text-transparent transition duration-200 peer-checked:border-emerald-400 peer-checked:bg-emerald-400 peer-checked:text-emerald-950 motion-safe:peer-checked:animate-check-bounce"
            >
              ✓
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function IconoMetodo({ id, label }: { id: MetodoPagoId; label: string }) {
  const sinFondo = id === 'tarjeta'

  if (id === 'tarjeta') {
    const marcas = [assetPago('visa'), assetPago('mastercard')].filter((src): src is string => Boolean(src))
    if (marcas.length > 0) {
      return (
        <span className="flex h-32 w-full items-center justify-center gap-2 rounded-xl px-3">
          {marcas.map((src) => (
            <img key={src} src={src} alt="" aria-hidden="true" className="max-h-14 max-w-28 object-contain" />
          ))}
        </span>
      )
    }
  }

  const logo = assetPago(...CLAVES_LOGO[id])

  if (logo) {
    return (
      <span
        className={`grid h-32 w-full place-items-center overflow-hidden rounded-xl p-2 ${
          sinFondo ? '' : 'bg-white shadow-sm'
        }`}
      >
        <img src={logo} alt={label} className="h-full w-full object-contain" />
      </span>
    )
  }

  const respaldo = RESPALDO[id]
  return (
    <span className={`grid h-32 w-full place-items-center rounded-xl text-xs font-extrabold tracking-wide ${respaldo.clase}`}>
      {respaldo.texto}
    </span>
  )
}
