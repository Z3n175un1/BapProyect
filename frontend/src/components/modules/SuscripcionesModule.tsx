import { useCallback, useEffect, useState } from 'react'
import Icon, { type IconName } from '../ui/Icon'
import FormDrawer from '../ui/FormDrawer'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import {
  confirmarPago,
  descargarComprobante,
  listarSuscripciones,
  rechazarPago,
  type ListadoSuscripcionesAdmin,
  type ListadoSuscripcionesPropia,
  type SuscripcionAdmin,
} from '../../services/registroApi'

const ESTADO: Record<string, { label: string; clase: string; icono: IconName }> = {
  pendiente_pago: { label: 'Pendiente de pago', clase: 'bg-pineapple-50 text-pineapple-700 ring-1 ring-pineapple-200', icono: 'clock' },
  activa: { label: 'Activa', clase: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200', icono: 'check-circle' },
  en_prorroga: { label: 'En prórroga', clase: 'bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200', icono: 'clock' },
  suspendida: { label: 'Suspendida', clase: 'bg-red-50 text-red-600 ring-1 ring-red-200', icono: 'alert-triangle' },
  cancelada: { label: 'Cancelada', clase: 'bg-navy-50 text-navy-500 ring-1 ring-navy-200', icono: 'x' },
  vencida: { label: 'Vencida', clase: 'bg-red-50 text-red-600 ring-1 ring-red-200', icono: 'alert-triangle' },
}

function fecha(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString('es-BO', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
}

/** Panel REAL del módulo suscripcion (FASE 4).
 *  - SUPER ADMIN: cola de empresas con pago pendiente + aprobar/rechazar.
 *  - SUPERVISOR: su suscripción y pagos. */
export default function SuscripcionesModule({ module }: { module: ModuleLink }) {
  const { token, user } = useAuth()
  const esAdmin = user?.roles.includes('ADMINISTRADOR') ?? false

  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [aviso, setAviso] = useState<string | undefined>()
  const [admin, setAdmin] = useState<ListadoSuscripcionesAdmin | null>(null)
  const [propia, setPropia] = useState<ListadoSuscripcionesPropia | null>(null)
  const [procesandoId, setProcesandoId] = useState<number | null>(null)
  const [modalRechazo, setModalRechazo] = useState<SuscripcionAdmin | null>(null)
  const [motivo, setMotivo] = useState('')

  const listar = useCallback(async () => {
    if (!token) return
    setCargando(true)
    setError(undefined)
    try {
      const datos = await listarSuscripciones(token)
      if (datos.ambito === 'TODAS') setAdmin(datos)
      else setPropia(datos)
    } catch (excepcion) {
      setError(excepcion instanceof Error ? excepcion.message : 'No se pudo listar las suscripciones.')
    } finally {
      setCargando(false)
    }
  }, [token])

  useEffect(() => {
    void listar()
  }, [listar])

  const aprobar = async (solicitud: SuscripcionAdmin) => {
    if (!token || !solicitud.pago_pendiente) return
    setProcesandoId(solicitud.suscripcion_id)
    setError(undefined)
    try {
      setAviso(await confirmarPago(token, solicitud.pago_pendiente.pago_id))
      await listar()
    } catch (excepcion) {
      setError(excepcion instanceof Error ? excepcion.message : 'No se pudo confirmar el pago.')
    } finally {
      setProcesandoId(null)
    }
  }

  const rechazar = async () => {
    if (!token || !modalRechazo?.pago_pendiente) return
    if (motivo.trim().length < 4) {
      setError('Escribe un motivo para el rechazo.')
      return
    }
    setProcesandoId(modalRechazo.suscripcion_id)
    setError(undefined)
    try {
      setAviso(await rechazarPago(token, modalRechazo.pago_pendiente.pago_id, motivo.trim()))
      setModalRechazo(null)
      setMotivo('')
      await listar()
    } catch (excepcion) {
      setError(excepcion instanceof Error ? excepcion.message : 'No se pudo rechazar el pago.')
    } finally {
      setProcesandoId(null)
    }
  }

  /* ============================================================
     Vista del SUPERVISOR: su propia suscripción.
     ============================================================ */
  if (!esAdmin) {
    return (
      <div className="space-y-6 animate-blurred-fade-in">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">{module.label}</h1>
          <p className="mt-1 max-w-2xl text-sm text-navy-500">{module.description}</p>
        </header>

        {aviso && !error && (
          <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800" role="status">
            <Icon name="check-circle" className="mt-0.5 h-5 w-5 shrink-0" />
            <p>{aviso}</p>
          </div>
        )}
        {error && (
          <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
            <Icon name="alert-triangle" className="mt-0.5 h-5 w-5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {cargando ? (
          <Cargando />
        ) : propia ? (
          <>
            <VistaResumen propia={propia} />
            <HistorialPagos propia={propia} onDescargar={descargarComprobante} token={token} />
          </>
        ) : (
          <section className="rounded-2xl bg-white p-10 text-center shadow-sm ring-1 ring-navy-100">
            <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-50 text-navy-300 ring-1 ring-navy-100">
              <Icon name="wallet" className="h-6 w-6" />
            </span>
            <h2 className="text-lg font-bold text-navy-900">Tu empresa aún no tiene suscripción registrada</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-navy-500">
              Regístrate en la página pública o contacta a BAP SRL por WhatsApp para activar tu plan.
            </p>
          </section>
        )}
      </div>
    )
  }

  /* ============================================================
     Vista del SUPER ADMIN.
     ============================================================ */
  const pendientes = admin?.suscripciones.filter((s) => s.estado === 'pendiente_pago') ?? []
  const demas = admin?.suscripciones.filter((s) => s.estado !== 'pendiente_pago') ?? []

  return (
    <div className="space-y-6 animate-blurred-fade-in">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">{module.label}</h1>
          <p className="mt-1 max-w-2xl text-sm text-navy-500">{module.description}</p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-navy-700 ring-1 ring-navy-100">
          <Icon name="wallet" className="h-3.5 w-3.5 text-navy-400" />
          SUPER ADMIN · empresas cliente (test.suscripciones)
        </span>
      </header>

      {aviso && !error && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800" role="status">
          <Icon name="check-circle" className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{aviso}</p>
        </div>
      )}
      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
          <Icon name="alert-triangle" className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {cargando ? (
        <Cargando />
      ) : (
        <>
          <section className="rounded-2xl bg-white shadow-sm ring-1 ring-navy-100">
            <header className="border-b border-navy-100 px-5 py-4">
              <h2 className="text-xs font-bold uppercase tracking-widest text-navy-500">
                Pagos pendientes de confirmación ({pendientes.length})
              </h2>
            </header>
            <div className="p-2">
              {pendientes.length === 0 ? (
                <p className="py-10 text-center text-sm text-navy-500">No hay pagos pendientes por revisar.</p>
              ) : (
                <ul className="divide-y divide-navy-50">
                  {pendientes.map((s) => (
                    <li key={s.suscripcion_id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4 transition-colors hover:bg-navy-50/50">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-pineapple-50 text-pineapple-600 ring-1 ring-pineapple-200">
                        <Icon name="clock" className="h-4 w-4" />
                      </span>
                      <div className="min-w-48 flex-1">
                        <p className="text-sm font-semibold text-navy-900">{s.razon_social}</p>
                        <p className="text-xs text-navy-500">
                          {s.titular?.nombre_completo ?? '—'} · {s.titular?.correo ?? '—'} · NIT {s.nit}
                        </p>
                      </div>
                      <div className="text-xs text-navy-600">
                        <p>{s.plan_nombre}</p>
                        <p className="font-semibold tabular-nums text-navy-800">
                          {s.pago_pendiente?.monto.toLocaleString('es-BO')} {s.pago_pendiente?.moneda}
                        </p>
                      </div>
                      <span className="text-xs text-navy-400">{fecha(s.creado_en)}</span>
                      <div className="flex gap-1.5">
                        {s.pago_pendiente?.tiene_comprobante && (
                          <button
                            type="button"
                            onClick={() => token && void descargarComprobante(token, s.pago_pendiente!.pago_id)}
                            title="Descargar comprobante"
                            aria-label={`Comprobante de ${s.razon_social}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-navy-400 transition-colors hover:bg-navy-100 hover:text-navy-800"
                          >
                            <Icon name="download" className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void aprobar(s)}
                          disabled={procesandoId !== null}
                          className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {procesandoId === s.suscripcion_id ? (
                            <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-transparent" aria-hidden="true" />
                          ) : (
                            <Icon name="check-circle" className="h-3.5 w-3.5" />
                          )}
                          Aprobar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAviso(undefined)
                            setMotivo('')
                            setModalRechazo(s)
                          }}
                          disabled={procesandoId !== null}
                          className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-red-600 ring-1 ring-red-200 transition-colors hover:bg-red-50 disabled:opacity-50"
                        >
                          <Icon name="x" className="h-3.5 w-3.5" />
                          Rechazar
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="rounded-2xl bg-white shadow-sm ring-1 ring-navy-100">
            <header className="border-b border-navy-100 px-5 py-4">
              <h2 className="text-xs font-bold uppercase tracking-widest text-navy-500">
                Otras suscripciones ({demas.length})
              </h2>
            </header>
            <div className="p-2">
              {demas.length === 0 ? (
                <p className="py-10 text-center text-sm text-navy-500">Aún no hay suscripciones activas o cerradas.</p>
              ) : (
                <ul className="divide-y divide-navy-50">
                  {demas.map((s) => {
                    const estado = ESTADO[s.estado] ?? ESTADO.cancelada
                    return (
                      <li key={s.suscripcion_id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 transition-colors hover:bg-navy-50/50">
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ${estado.clase.split(' ').slice(0, 1).join(' ')}`}>
                          <Icon name={estado.icono} className={`h-4 w-4 ${s.estado === 'activa' ? 'text-emerald-600' : 'text-navy-400'}`} />
                        </span>
                        <div className="min-w-48 flex-1">
                          <p className="text-sm font-semibold text-navy-900">{s.razon_social}</p>
                          <p className="text-xs text-navy-500">{s.plan_nombre} · {s.titular?.correo ?? '—'}</p>
                        </div>
                        <span className="text-xs text-navy-500">
                          {s.fecha_vencimiento ? `Vence ${fecha(s.fecha_vencimiento)}` : 'Sin vigencia'}
                        </span>
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${estado.clase}`}>
                          <Icon name={estado.icono} className="h-3 w-3" />
                          {estado.label}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </section>
        </>
      )}

      <p className="text-xs text-navy-400">
        Al aprobar un pago: el pago pasa a `aprobado`, la suscripción a `activa` (con vencimiento según el
        plan), la cuenta del titular se activa y queda registrado en `historial_suscripciones`.
      </p>

      {/* --- Panel lateral: rechazar pago --- */}
      {modalRechazo && (
        <FormDrawer
          titulo="Rechazar pago"
          subtitulo={modalRechazo.razon_social}
          textoEnviar="Rechazar pago"
          enviando={procesandoId !== null}
          onClose={() => setModalRechazo(null)}
          onSubmit={(e) => {
            e.preventDefault()
            void rechazar()
          }}
          ancho="sm"
        >
          <div className="space-y-4">
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Motivo del rechazo *</span>
              <textarea
                required
                minLength={4}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                maxLength={255}
                rows={3}
                placeholder="Ej.: El comprobante no es legible"
                className="mt-1.5 w-full resize-none rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-300 focus:border-pineapple-400 focus:outline-none focus:ring-2 focus:ring-pineapple-200"
              />
            </label>
            <p className="rounded-xl bg-white px-3 py-2 text-xs text-navy-700 ring-1 ring-navy-100">
              El motivo se enviará por correo al titular. La suscripción sigue pendiente: podrá subir otro
              comprobante contactándose por WhatsApp.
            </p>
          </div>
        </FormDrawer>
      )}
    </div>
  )
}

/** Resumen PROPIO del SUPERVISOR: plan, estado y vigencia. */
function VistaResumen({ propia }: { propia: ListadoSuscripcionesPropia }) {
  const suscripcion = propia.suscripcion
  if (!suscripcion) return null
  const estado = ESTADO[suscripcion.estado] ?? ESTADO.cancelada
  const dias = suscripcion.fecha_vencimiento
    ? Math.max(0, Math.ceil((new Date(suscripcion.fecha_vencimiento).getTime() - Date.now()) / 86_400_000))
    : null

  return (
    <section className="rounded-2xl bg-white shadow-sm ring-1 ring-navy-100">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-100 px-5 py-4">
        <h2 className="text-xs font-bold uppercase tracking-widest text-navy-500">Mi suscripción</h2>
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${estado.clase}`}>
          <Icon name={estado.icono} className="h-3 w-3" />
          {estado.label}
        </span>
      </header>
      <div className="grid gap-4 p-5 sm:grid-cols-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-navy-400">Plan</p>
          <p className="mt-1 text-sm font-bold text-navy-900">{suscripcion.plan_nombre}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-navy-400">Precio</p>
          <p className="mt-1 text-sm font-bold tabular-nums text-navy-900">
            {suscripcion.precio.toLocaleString('es-BO')} {suscripcion.moneda}
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-navy-400">Vigencia</p>
          <p className="mt-1 text-sm font-bold text-navy-900">{fecha(suscripcion.fecha_inicio)} — {fecha(suscripcion.fecha_vencimiento)}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-navy-400">Días restantes</p>
          <p className={`mt-1 text-sm font-bold tabular-nums ${dias !== null && dias <= 7 ? 'text-pineapple-600' : 'text-navy-900'}`}>
            {suscripcion.estado === 'activa' && dias !== null ? `${dias} días` : '—'}
          </p>
        </div>
      </div>
    </section>
  )
}

/** Historial de pagos del SUPERVISOR, con descarga de comprobante. */
function HistorialPagos({
  propia,
  onDescargar,
  token,
}: {
  propia: ListadoSuscripcionesPropia
  onDescargar: (token: string, pagoId: number) => Promise<void>
  token: string | null
}) {
  if (propia.pagos.length === 0) return null
  return (
    <section className="rounded-2xl bg-white shadow-sm ring-1 ring-navy-100">
      <header className="border-b border-navy-100 px-5 py-4">
        <h2 className="text-xs font-bold uppercase tracking-widest text-navy-500">Mis pagos ({propia.pagos.length})</h2>
      </header>
      <ul className="divide-y divide-navy-50">
        {propia.pagos.map((pago) => {
          const clasePago =
            pago.estado === 'aprobado'
              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
              : pago.estado === 'rechazado'
                ? 'bg-red-50 text-red-600 ring-1 ring-red-200'
                : 'bg-pineapple-50 text-pineapple-700 ring-1 ring-pineapple-200'
          return (
            <li key={pago.pago_id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 transition-colors hover:bg-navy-50/50">
              <span className="min-w-40 flex-1 text-sm font-semibold tabular-nums text-navy-900">
                {pago.monto.toLocaleString('es-BO')} {pago.moneda}
              </span>
              <span className="text-xs text-navy-500">{pago.metodo_pago ?? '—'}</span>
              <span className="text-xs text-navy-400">{fecha(pago.creado_en)}</span>
              <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ${clasePago}`}>
                {pago.estado}
              </span>
              {pago.tiene_comprobante && token && (
                <button
                  type="button"
                  onClick={() => void onDescargar(token, pago.pago_id)}
                  title="Descargar comprobante"
                  aria-label={`Comprobante del pago ${pago.pago_id}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-navy-400 transition-colors hover:bg-navy-100 hover:text-navy-800"
                >
                  <Icon name="download" className="h-4 w-4" />
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Cargando() {
  return (
    <div className="flex w-full items-center justify-center gap-3 rounded-2xl bg-white py-14 text-sm font-medium text-navy-400 shadow-sm ring-1 ring-navy-100">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
      Cargando suscripciones…
    </div>
  )
}
