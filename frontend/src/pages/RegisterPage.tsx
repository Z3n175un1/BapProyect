import { useEffect, useId, useState, type ChangeEvent, type ReactNode } from 'react'
import Icon from '../components/ui/Icon'
import MetodoPagoPage from './MetodoPagoPage'
import { obtenerPlanes, registrarse, type PlanPublico } from '../services/registroApi'
import { verificarPagoQR } from '../services/pagosApi'

interface Formulario {
  nombre: string
  apellidos: string
  correo: string
  contrasena: string
  confirmacion: string
  razon_social: string
  nit: string
  telefono: string
  direccion: string
  planId: number
}

const VACIO: Formulario = {
  nombre: '',
  apellidos: '',
  correo: '',
  contrasena: '',
  confirmacion: '',
  razon_social: '',
  nit: '',
  telefono: '',
  direccion: '',
  planId: 0,
}

/** FASE 4 — register público: cuenta + empresa + pago (QR/transferencia). */
export default function RegisterPage() {
  const [paso, setPaso] = useState(1)
  const [planes, setPlanes] = useState<PlanPublico[]>([])
  const [formulario, setFormulario] = useState<Formulario>(VACIO)
  const [acuerdos, setAcuerdos] = useState({ terminos: false, privacidad: false, confidencialidad: false, todos: false })
  const [archivo, setArchivo] = useState<{ nombre: string; base64: string } | null>(null)
  const [error, setError] = useState<string | undefined>()
  const [enviando, setEnviando] = useState(false)
  const [exito, setExito] = useState<{ message: string } | null>(null)

  useEffect(() => {
    document.title = 'VisualGas · Crear cuenta'
    obtenerPlanes()
      .then((datos) => setPlanes(datos.planes))
      .catch(() => setError('No se pudieron cargar los planes. Intenta de nuevo.'))
  }, [])

  const campo = (clave: keyof Formulario) => ({
    value: formulario[clave],
    onChange: (e: ChangeEvent<HTMLInputElement>) =>
      setFormulario((a) => ({ ...a, [clave]: e.target.value })),
  })

  /* ------------------- Paso 1: cuenta + acuerdos ------------------- */
  const validarPaso1 = (): string | null => {
    if (formulario.nombre.trim().length < 2 || formulario.apellidos.trim().length < 2) {
      return 'Completa tu nombre y apellidos.'
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(formulario.correo.trim())) {
      return 'Ingresa un correo válido.'
    }
    if (formulario.contrasena.length < 8) {
      return 'La contraseña debe tener al menos 8 caracteres.'
    }
    if (formulario.contrasena !== formulario.confirmacion) {
      return 'Las contraseñas no coinciden.'
    }
    if (!acuerdos.terminos || !acuerdos.privacidad || !acuerdos.confidencialidad) {
      return 'Debes aceptar los Términos y Condiciones, la Política de Privacidad y el Acuerdo de Confidencialidad.'
    }
    return null
  }

  const alternarAcuerdo = (clave: 'terminos' | 'privacidad' | 'confidencialidad') => {
    setAcuerdos((a) => {
      const siguiente = { ...a, [clave]: !a[clave] }
      siguiente.todos = siguiente.terminos && siguiente.privacidad && siguiente.confidencialidad
      return siguiente
    })
  }

  const alternarTodos = () => {
    setAcuerdos((a) => {
      const valor = !a.todos
      return { terminos: valor, privacidad: valor, confidencialidad: valor, todos: valor }
    })
  }

  /* ------------------- Paso 2: empresa ------------------- */
  const validarPaso2 = (): string | null => {
    if (formulario.razon_social.trim().length < 3) return 'Ingresa la razón social de tu empresa.'
    if (formulario.nit.trim().length < 3) return 'Ingresa el NIT de tu empresa.'
    if (formulario.telefono.trim().length < 6) return 'Ingresa un teléfono de contacto válido.'
    if (formulario.direccion.trim().length < 5) return 'Ingresa la dirección de tu empresa.'
    return null
  }

  /* ------------------- Paso 3: elegir plan ------------------- */
  const validarPaso3 = (): string | null => {
    if (!formulario.planId) return 'Selecciona un plan.'
    return null
  }

  /* ------------------- Paso 5: comprobante ------------------- */
  const validarPaso5 = (): string | null => {
    if (!archivo) return 'Adjunta el comprobante de pago.'
    return null
  }

  const avanzar = () => {
    const mensaje = paso === 1 ? validarPaso1() : paso === 2 ? validarPaso2() : validarPaso3()
    if (mensaje) {
      setError(mensaje)
      return
    }
    setError(undefined)
    setPaso((actual) => actual + 1)
  }

  const seleccionarArchivo = async (e: ChangeEvent<HTMLInputElement>) => {
    const seleccionado = e.target.files?.[0]
    if (!seleccionado) return
    if (seleccionado.size > 4 * 1024 * 1024) {
      setError('El comprobante supera el tamaño máximo (4 MB).')
      return
    }
    const lector = new FileReader()
    lector.onload = () => {
      setArchivo({ nombre: seleccionado.name, base64: String(lector.result) })
      setError(undefined)
    }
    lector.readAsDataURL(seleccionado)
  }

  const enviar = async () => {
    const mensaje = validarPaso5()
    if (mensaje) {
      setError(mensaje)
      return
    }
    if (!archivo) return
    setEnviando(true)
    setError(undefined)
    try {
      const respuesta = await registrarse({
        cuenta: {
          nombre: formulario.nombre.trim(),
          apellidos: formulario.apellidos.trim(),
          correo: formulario.correo.trim(),
          contrasena: formulario.contrasena,
          confirmacion: formulario.confirmacion,
        },
        empresa: {
          razon_social: formulario.razon_social.trim(),
          nit: formulario.nit.trim().toUpperCase(),
          telefono: formulario.telefono.trim(),
          direccion: formulario.direccion.trim(),
        },
        acuerdos: { eula: acuerdos.terminos, privacidad: acuerdos.privacidad, acuerdo: acuerdos.confidencialidad },
        pago: {
          plan_id: formulario.planId,
          comprobante_base64: archivo.base64,
          nombre_archivo: archivo.nombre,
        },
      })
      setExito(respuesta)
    } catch (excepcion) {
      setError(excepcion instanceof Error ? excepcion.message : 'No se pudo registrar la solicitud.')
    } finally {
      setEnviando(false)
    }
  }

  const planSeleccionado = planes.find((p) => p.plan_id === formulario.planId)

  /* ------------------- Paso 4: pasarela de pago (pantalla completa) ------------------- */
  if (paso === 4) {
    return (
      <MetodoPagoPage
        montoBs={planSeleccionado?.precio ?? 0}
        concepto={planSeleccionado?.nombre ?? 'Plan VisualGas'}
        onVolver={() => setPaso(3)}
        onPagoExitoso={() => setPaso(5)}
        onVerificarPagoQR={async (id) => {
          /*
           * Mock: la verificación real del QR debe venir del backend (webhook/estado).
           * Tras verificar pasamos al comprobante; esto no confirma el pago.
           */
          await verificarPagoQR(id)
          setPaso(5)
        }}
      />
    )
  }

  /* ------------------- Pantalla de éxito ------------------- */
  if (exito) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-6 py-24">
        <div className="w-full max-w-lg animate-fade-in-up rounded-3xl border border-white/10 bg-slate-900/60 p-10 text-center">
          <span className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-400/10 text-emerald-300 ring-1 ring-emerald-400/30">
            <Icon name="check-circle" className="h-8 w-8" />
          </span>
          <h1 className="text-2xl font-bold text-white">Solicitud enviada</h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            {exito.message} Te avisaremos al correo <strong className="text-white">{formulario.correo}</strong> cuando
            confirmemos el pago.
          </p>
          <a
            href="#/login"
            className="mt-8 inline-block rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 px-7 py-3 font-semibold text-slate-950 shadow-lg transition-transform hover:-translate-y-1"
          >
            Ir al inicio de sesión
          </a>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12">
      <div className="w-full max-w-2xl">
        <a href="#/landing" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-400 transition-colors hover:text-white">
          <Icon name="arrow-right" className="h-4 w-4 rotate-180" />
          Volver al inicio
        </a>

        <div className="animate-fade-in-up overflow-hidden rounded-3xl border border-white/10 bg-slate-900/60 shadow-2xl">
          <header className="bg-gradient-to-r from-emerald-400/10 to-cyan-400/10 px-8 py-6">
            <h1 className="text-2xl font-bold text-white">¿Quieres un sistema contable?</h1>
            <p className="mt-1 text-sm text-slate-400">
              Completa tu registro y paga tu plan en línea. Al final sube tu comprobante y confirmamos tu cuenta.
            </p>
            <Pasos actual={paso === 5 ? 4 : paso === 4 ? 3 : paso} />
          </header>

          <div className="space-y-6 px-8 py-8">
            {error && (
              <div className="flex items-start gap-3 rounded-2xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-200" role="alert">
                <Icon name="alert-triangle" className="mt-0.5 h-5 w-5 shrink-0" />
                <p>{error}</p>
              </div>
            )}

            {paso === 1 && (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Campo etiqueta="Nombre" required>
                    <input {...campo('nombre')} maxLength={80} placeholder="Javier" className={claseInput} />
                  </Campo>
                  <Campo etiqueta="Apellidos" required>
                    <input {...campo('apellidos')} maxLength={80} placeholder="Mamani Torres" className={claseInput} />
                  </Campo>
                </div>
                <Campo etiqueta="Correo electrónico" required>
                  <input {...campo('correo')} type="email" maxLength={120} placeholder="tucorreo@empresa.bo" className={claseInput} />
                </Campo>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Campo etiqueta="Contraseña" required>
                    <input {...campo('contrasena')} type="password" maxLength={255} placeholder="Mínimo 8 caracteres" className={claseInput} />
                  </Campo>
                  <Campo etiqueta="Verificación de contraseña" required>
                    <input {...campo('confirmacion')} type="password" maxLength={255} placeholder="Repite tu contraseña" className={claseInput} />
                  </Campo>
                </div>

                <div className="space-y-2.5 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                  <Check etiqueta="Acepto el Contrato de Términos y Condiciones" enlace="#/legal/terminos" checked={acuerdos.terminos} onChange={() => alternarAcuerdo('terminos')} />
                  <Check etiqueta="Acepto la Política de Privacidad y Protección de Datos" enlace="#/legal/privacidad" checked={acuerdos.privacidad} onChange={() => alternarAcuerdo('privacidad')} />
                  <Check etiqueta="Acepto el Acuerdo de Confidencialidad" enlace="#/legal/confidencialidad" checked={acuerdos.confidencialidad} onChange={() => alternarAcuerdo('confidencialidad')} />
                  <div className="mt-3 border-t border-white/10 pt-3">
                    <Check etiqueta="Acepto todos los términos y documentos anteriores" checked={acuerdos.todos} onChange={alternarTodos} />
                  </div>
                </div>
              </>
            )}

            {paso === 2 && (
              <>
                <Campo etiqueta="Nombre de la empresa" required>
                  <input {...campo('razon_social')} maxLength={160} placeholder="ACME Boliviana SRL" className={claseInput} />
                </Campo>
                <Campo etiqueta="Dirección empresa" required>
                  <input {...campo('direccion')} maxLength={255} placeholder="Av. Arce #1234, La Paz" className={claseInput} />
                </Campo>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Campo etiqueta="NIT" required>
                    <input {...campo('nit')} maxLength={30} placeholder="1023456789" className={claseInput} />
                  </Campo>
                  <Campo etiqueta="Teléfono" required>
                    <input {...campo('telefono')} maxLength={15} placeholder="70012345" className={claseInput} />
                  </Campo>
                </div>
                <p className="rounded-2xl bg-cyan-400/10 p-4 text-xs text-cyan-100 ring-1 ring-cyan-400/20">
                  Con estos datos creamos la cuenta de tu empresa en VisualGas. Tu usuario será
                  <strong className="text-white"> Supervisor</strong>: administrará sus propios usuarios, roles y reportes.
                </p>
              </>
            )}

            {paso === 3 && (
              <>
                <div>
                  <p className="mb-3 text-xs font-bold uppercase tracking-widest text-slate-400">Elige tu plan</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {planes.map((plan) => (
                      <button
                        key={plan.plan_id}
                        type="button"
                        onClick={() => setFormulario((a) => ({ ...a, planId: plan.plan_id }))}
                        className={`rounded-2xl border p-5 text-left transition-all duration-300 ${
                          formulario.planId === plan.plan_id
                            ? 'border-emerald-400/60 bg-emerald-400/10 shadow-lg shadow-emerald-500/10'
                            : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                        }`}
                      >
                        <p className="text-sm font-bold uppercase tracking-widest text-emerald-300">{plan.nombre}</p>
                        <p className="mt-2 text-2xl font-bold text-white">
                          {plan.precio.toLocaleString('es-BO')} <span className="text-sm font-medium text-slate-400">{plan.moneda}</span>
                        </p>
                        <p className="mt-1 text-xs text-slate-400">{plan.duracion_meses === 1 ? '1 mes de servicio' : `${plan.duracion_meses} meses de servicio`}</p>
                        {plan.descripcion && <p className="mt-2 text-xs leading-relaxed text-slate-500">{plan.descripcion}</p>}
                      </button>
                    ))}
                    {planes.length === 0 && (
                      <p className="text-sm text-slate-400">Los planes se publicarán pronto. Contáctanos por WhatsApp.</p>
                    )}
                  </div>
                </div>

              </>
            )}

            {paso === 5 && (
              <Campo etiqueta="Comprobante de pago (JPG, PNG, WEBP o PDF · máx. 4 MB)" required>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => void seleccionarArchivo(e)}
                  className="w-full cursor-pointer rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-400/10 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-emerald-300"
                />
                {archivo && <p className="mt-2 text-xs text-emerald-300">Adjunto: {archivo.nombre}</p>}
              </Campo>
            )}

            <footer className="flex items-center justify-between gap-3 border-t border-white/10 pt-6">
              {paso > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setError(undefined)
                    setPaso((actual) => (actual === 5 ? 3 : actual - 1))
                  }}
                  className="rounded-full border border-white/15 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/5"
                >
                  Atrás
                </button>
              ) : (
                <span />
              )}

              {paso < 4 && (
                <button
                  type="button"
                  onClick={avanzar}
                  className="rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 px-6 py-2 text-sm font-semibold text-slate-950 shadow-lg transition-transform hover:-translate-y-0.5"
                >
                  {paso === 3 ? 'Ir al pago' : 'Continuar'}
                </button>
              )}
              {paso === 5 && (
                <button
                  type="button"
                  onClick={enviar}
                  disabled={enviando || planes.length === 0}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 px-6 py-2 text-sm font-semibold text-slate-950 shadow-lg transition-transform hover:-translate-y-0.5 disabled:opacity-60"
                >
                  {enviando && <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-950/40 border-t-transparent" aria-hidden="true" />}
                  {enviando ? 'Enviando…' : `Registrar${planSeleccionado ? ` (${planSeleccionado.precio.toLocaleString('es-BO')} ${planSeleccionado.moneda})` : ''}`}
                </button>
              )}
            </footer>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ==================== Piezas de la UI ==================== */

const claseInput =
  'w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400/60 focus:outline-none focus:ring-2 focus:ring-emerald-400/20'

function Campo({ etiqueta, required, children }: { etiqueta: string; required?: boolean; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-bold uppercase tracking-widest text-slate-400">
        {etiqueta} {required && <span className="text-emerald-400">*</span>}
      </span>
      <div className="mt-1.5">{children}</div>
    </label>
  )
}

function Check({ etiqueta, checked, onChange, enlace }: { etiqueta: string; checked: boolean; onChange: () => void; enlace?: string }) {
  const id = useId()
  return (
    <div className="flex items-start gap-3 text-sm text-slate-300">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="mt-0.5 h-4 w-4 rounded border-white/20 bg-white/5 accent-emerald-400"
      />
      <div className="leading-relaxed">
        <label htmlFor={id} className="cursor-pointer">
          {etiqueta}
        </label>
        {enlace && (
          <>
            {' '}
            <a
              href={enlace}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-emerald-300 underline-offset-2 hover:underline"
            >
              Ver documento
            </a>
          </>
        )}
      </div>
    </div>
  )
}

function Pasos({ actual }: { actual: number }) {
  const etiquetas = ['Cuenta', 'Empresa', 'Pago', 'Comprobante']
  return (
    <ol className="mt-5 flex items-center justify-center gap-1.5 sm:gap-2">
      {etiquetas.map((etiqueta, indice) => {
        const numero = indice + 1
        const activo = actual === numero
        const completo = actual > numero
        return (
          <li key={etiqueta} className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                activo
                  ? 'bg-emerald-400 text-slate-950'
                  : completo
                    ? 'bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/40'
                    : 'bg-white/5 text-slate-500 ring-1 ring-white/10'
              }`}
            >
              {completo ? <Icon name="check-circle" className="h-4 w-4" /> : numero}
            </span>
            <span className={`hidden truncate text-xs font-semibold sm:block ${activo ? 'text-white' : 'text-slate-500'}`}>
              {etiqueta}
            </span>
            {numero < etiquetas.length && <span className="h-px w-4 shrink-0 bg-white/10 sm:w-6" />}
          </li>
        )
      })}
    </ol>
  )
}
