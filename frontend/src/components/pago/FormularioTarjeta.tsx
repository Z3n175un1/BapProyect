import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  REGLAS_TARJETA,
  formatearNumeroTarjeta,
  formatearVencimiento,
  soloDigitos,
  validarDatosTarjeta,
} from '../../utils/validaciones'
import type { CampoObligatorioTarjeta, DatosTarjeta, ErroresTarjeta } from '../../types/pago'

interface FormularioTarjetaProps {
  onVolver: () => void
  onPagar: (datos: DatosTarjeta) => void
}

const DATOS_VACIOS: DatosTarjeta = {
  nombre: '',
  apellidos: '',
  numero: '',
  vencimiento: '',
  cvv: '',
  correo: '',
  ciudad: '',
  direccion: '',
  provincia: '',
  codigoPostal: '',
}

const CAMPOS_OBLIGATORIOS: CampoObligatorioTarjeta[] = [
  'nombre',
  'apellidos',
  'numero',
  'vencimiento',
  'cvv',
  'correo',
]

/* Filtros de entrada: bloquean caracteres no permitidos y avisan al usuario. */
const SOLO_LETRAS = /[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'.-]/g
const CORREO_PERMITIDO = /[^a-zA-Z0-9@._%+-]/g
const DIRECCION_PERMITIDA = /[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s#.,°º/-]/g

function limpiar(valor: string, prohibidos: RegExp): { valor: string; invalido: boolean } {
  const limpio = valor.replace(prohibidos, '')
  return { valor: limpio, invalido: limpio !== valor }
}

export default function FormularioTarjeta({ onVolver, onPagar }: FormularioTarjetaProps) {
  const [datos, setDatos] = useState<DatosTarjeta>(DATOS_VACIOS)
  const [errores, setErrores] = useState<ErroresTarjeta>({})
  const refs = useRef<Partial<Record<CampoObligatorioTarjeta, HTMLInputElement | null>>>({})

  const registrarRef = (campo: CampoObligatorioTarjeta) => (elemento: HTMLInputElement | null) => {
    refs.current[campo] = elemento
  }

  const cambiar = (campo: keyof DatosTarjeta) => (evento: ChangeEvent<HTMLInputElement>) => {
    const crudo = evento.target.value
    let valor = crudo
    let aviso: string | undefined

    switch (campo) {
      case 'nombre':
      case 'apellidos':
      case 'ciudad':
      case 'provincia': {
        const resultado = limpiar(crudo, SOLO_LETRAS)
        valor = resultado.valor
        if (resultado.invalido) aviso = 'Solo se permiten letras.'
        break
      }
      case 'numero': {
        if (/[^\d\s]/.test(crudo)) aviso = 'Solo se permiten números.'
        valor = formatearNumeroTarjeta(crudo)
        break
      }
      case 'vencimiento': {
        if (/[^\d/]/.test(crudo)) aviso = 'Solo se permiten números.'
        valor = formatearVencimiento(crudo)
        break
      }
      case 'cvv': {
        if (/[^\d]/.test(crudo)) aviso = 'Solo se permiten números.'
        valor = soloDigitos(crudo).slice(0, 4)
        break
      }
      case 'correo': {
        const resultado = limpiar(crudo, CORREO_PERMITIDO)
        valor = resultado.valor
        if (resultado.invalido) aviso = 'El correo tiene caracteres no válidos.'
        break
      }
      case 'direccion': {
        const resultado = limpiar(crudo, DIRECCION_PERMITIDA)
        valor = resultado.valor
        if (resultado.invalido) aviso = 'Caracteres no válidos en la dirección.'
        break
      }
      case 'codigoPostal': {
        if (/[^\d]/.test(crudo)) aviso = 'Solo se permiten números.'
        valor = soloDigitos(crudo).slice(0, 8)
        break
      }
    }

    setDatos((anterior) => ({ ...anterior, [campo]: valor }))
    setErrores((anterior) => {
      if (aviso) return { ...anterior, [campo]: aviso }
      if (anterior[campo]) return { ...anterior, [campo]: undefined }
      return anterior
    })
  }

  const validarCampo = (campo: CampoObligatorioTarjeta): void => {
    const error = REGLAS_TARJETA[campo](datos[campo])
    setErrores((anterior) => ({ ...anterior, [campo]: error ?? undefined }))
  }

  const enviar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    const nuevos = validarDatosTarjeta(datos)
    setErrores(nuevos)
    const primerError = CAMPOS_OBLIGATORIOS.find((campo) => nuevos[campo])
    if (primerError) {
      refs.current[primerError]?.focus()
      return
    }
    /*
     * SEGURIDAD: los datos de tarjeta no se envían a ningún endpoint propio.
     * Aquí se reemplazará la captura manual por Stripe Elements.
     */
    onPagar(datos)
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-1 flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Campo
          id="nombre"
          etiqueta="Nombre del titular"
          valor={datos.nombre}
          onChange={cambiar('nombre')}
          onBlur={() => validarCampo('nombre')}
          error={errores.nombre}
          inputRef={registrarRef('nombre')}
          autoComplete="cc-given-name"
          placeholder="Como aparece en la tarjeta"
        />
        <Campo
          id="apellidos"
          etiqueta="Apellidos"
          valor={datos.apellidos}
          onChange={cambiar('apellidos')}
          onBlur={() => validarCampo('apellidos')}
          error={errores.apellidos}
          inputRef={registrarRef('apellidos')}
          autoComplete="cc-family-name"
          placeholder="Apellidos del titular"
        />
        <Campo
          id="numero"
          etiqueta="Número de tarjeta"
          valor={datos.numero}
          onChange={cambiar('numero')}
          onBlur={() => validarCampo('numero')}
          error={errores.numero}
          inputRef={registrarRef('numero')}
          inputMode="numeric"
          autoComplete="cc-number"
          placeholder="0000 0000 0000 0000"
          maxLength={23}
          anchoCompleto
        />
        <Campo
          id="vencimiento"
          etiqueta="Vencimiento"
          valor={datos.vencimiento}
          onChange={cambiar('vencimiento')}
          onBlur={() => validarCampo('vencimiento')}
          error={errores.vencimiento}
          inputRef={registrarRef('vencimiento')}
          inputMode="numeric"
          autoComplete="cc-exp"
          placeholder="MM/AA"
          maxLength={5}
        />
        <Campo
          id="cvv"
          etiqueta="Código de seguridad (CVV)"
          valor={datos.cvv}
          onChange={cambiar('cvv')}
          onBlur={() => validarCampo('cvv')}
          error={errores.cvv}
          inputRef={registrarRef('cvv')}
          type="password"
          inputMode="numeric"
          autoComplete="cc-csc"
          placeholder="•••"
          maxLength={4}
          ayuda="3 o 4 dígitos al reverso"
        />
        <Campo
          id="correo"
          etiqueta="Correo electrónico"
          valor={datos.correo}
          onChange={cambiar('correo')}
          onBlur={() => validarCampo('correo')}
          error={errores.correo}
          inputRef={registrarRef('correo')}
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="facturacion@tuempresa.com"
          anchoCompleto
        />
        <Campo
          id="ciudad"
          etiqueta="Ciudad"
          valor={datos.ciudad}
          onChange={cambiar('ciudad')}
          autoComplete="address-level2"
          placeholder="La Paz"
        />
        <Campo
          id="direccion"
          etiqueta="Dirección"
          valor={datos.direccion}
          onChange={cambiar('direccion')}
          autoComplete="street-address"
          placeholder="Av. Arce #1234"
          anchoCompleto
        />
        <Campo
          id="provincia"
          etiqueta="Provincia"
          valor={datos.provincia}
          onChange={cambiar('provincia')}
          autoComplete="address-level1"
          placeholder="Murillo"
        />
        <Campo
          id="codigoPostal"
          etiqueta="Código postal"
          valor={datos.codigoPostal}
          onChange={cambiar('codigoPostal')}
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="0000"
        />
      </div>

      <div className="mt-auto flex flex-col-reverse gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onVolver}
          className="inline-flex min-h-11 items-center justify-center rounded-full border-[1.5px] border-white/15 px-6 text-sm font-semibold text-white transition-colors hover:border-white/35"
        >
          Volver
        </button>
        <button
          type="submit"
          className="inline-flex min-h-12 items-center justify-center rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 px-7 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition-transform hover:-translate-y-0.5 active:scale-[.98]"
        >
          Pagar
        </button>
      </div>
    </form>
  )
}

interface CampoProps {
  id: string
  etiqueta: string
  valor: string
  onChange: (evento: ChangeEvent<HTMLInputElement>) => void
  onBlur?: () => void
  error?: string
  inputRef?: (elemento: HTMLInputElement | null) => void
  type?: 'text' | 'email' | 'password'
  inputMode?: 'text' | 'numeric' | 'email'
  autoComplete?: string
  placeholder?: string
  maxLength?: number
  ayuda?: string
  anchoCompleto?: boolean
}

function Campo({
  id,
  etiqueta,
  valor,
  onChange,
  onBlur,
  error,
  inputRef,
  type = 'text',
  inputMode,
  autoComplete,
  placeholder,
  maxLength,
  ayuda,
  anchoCompleto = false,
}: CampoProps) {
  const descrito = ayuda ? `ayuda-${id} error-${id}` : `error-${id}`
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${anchoCompleto ? 'col-span-full' : ''}`}>
      <label htmlFor={id} className="text-xs font-bold uppercase tracking-widest text-slate-400">
        {etiqueta}
      </label>
      <input
        id={id}
        name={id}
        ref={inputRef}
        type={type}
        value={valor}
        onChange={onChange}
        onBlur={onBlur}
        autoCapitalize="off"
        spellCheck={false}
        inputMode={inputMode}
        autoComplete={autoComplete}
        placeholder={placeholder}
        maxLength={maxLength}
        aria-invalid={error ? true : false}
        aria-describedby={descrito}
        className={`w-full rounded-xl border bg-white/[0.03] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/20 ${
          error ? 'border-red-400' : 'border-white/10'
        }`}
      />
      {ayuda && (
        <span id={`ayuda-${id}`} className="text-xs text-slate-500">
          {ayuda}
        </span>
      )}
      <span id={`error-${id}`} className="min-h-4 text-xs text-red-300">
        {error ?? ''}
      </span>
    </div>
  )
}
