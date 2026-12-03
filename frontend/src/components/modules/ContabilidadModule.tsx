import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import Icon, { type IconName } from '../ui/Icon'
import FormDrawer from '../ui/FormDrawer'
import ConfirmDialog from '../ui/ConfirmDialog'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import {
  listarPlanCuentas,
  crearCuenta,
  editarCuenta,
  darDeBajaCuenta,
  obtenerConfiguracionContable,
  guardarConfiguracionContable,
  listarLibro,
  listarPeriodos,
  crearPeriodo,
  cerrarPeriodo,
  listarComprobantes,
  crearComprobante,
  editarComprobante,
  detalleComprobante,
  contabilizarComprobante,
  anularComprobante,
  listarReportesContables,
  listarDescarga,
  listarEstadisticas,
  type PlanCuentasRespuesta,
  type CuentaContable,
  type LibroRespuesta,
  type PeriodosRespuesta,
  type ComprobantesRespuesta,
  type FiltrosComprobantes,
  type ModoBusquedaComprobante,
  type ReportesRespuesta,
  type EstadisticasRespuesta,
} from '../../services/contabilidadApi'

const PATRONES_NIVEL: Record<number, string> = {
  2: 'x-xx',
  3: 'x-x-xx',
  4: 'x-x-x-xxxx',
  5: 'x-x-x-xx-xxx',
  6: 'x-x-x-xx-xxx-xxxx',
}

const SEGMENTOS_NIVEL: string[][] = [
  ['1', '01', '001', '0001', '00001', '000001'],
  ['1', '02', '001', '0002', '00002', '000002'],
  ['1', '03', '002', '0003', '00003', '000003'],
]

function ejemploNiveles(niveles: number): string[] {
  return SEGMENTOS_NIVEL.map((segmentos) => segmentos.slice(0, niveles).join('-'))
}

/** Ancho sugerido del segmento de código según el nivel (si no hay hermanos). */
const ANCHOS_NIVEL: Record<number, number> = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 3, 6: 4 }

/**
 * Genera el código del siguiente hijo de una cuenta padre siguiendo el último
 * segmento numérico de sus hijos directos (p. ej. 1-01 → 1-02, 1-01 → 1-01-004).
 */
function siguienteCodigo(padre: CuentaContable, cuentas: CuentaContable[]): string {
  const prefijo = `${padre.codigo}-`
  const nivelHijo = padre.nivel + 1
  const segmentos = cuentas
    .filter((c) => c.codigo.startsWith(prefijo))
    .map((c) => c.codigo.slice(prefijo.length))
    .filter((resto) => /^\d+$/.test(resto))
  const maximo = segmentos.reduce((max, s) => Math.max(max, Number(s)), 0)
  const ancho = segmentos.reduce((w, s) => Math.max(w, s.length), ANCHOS_NIVEL[nivelHijo] ?? 2)
  return prefijo + String(maximo + 1).padStart(ancho, '0')
}

const claseTabla =
  'w-full text-sm [&_th]:border-b [&_th]:border-navy-100 [&_th]:bg-navy-50/60 [&_th]:px-4 [&_th]:py-2.5 [&_th]:text-left [&_th]:text-[11px] [&_th]:uppercase [&_th]:tracking-wider [&_th]:font-semibold [&_th]:text-navy-400 [&_td]:border-b [&_td]:border-navy-50 [&_td]:px-4 [&_td]:py-3'

const claseCard =
  'rounded-2xl bg-white p-5 shadow-sm ring-1 ring-navy-100 animate-blurred-fade-in'

const claseInput =
  'mt-1.5 w-full rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-300 focus:border-pineapple-400 focus:outline-none focus:ring-2 focus:ring-pineapple-200'

const claseLabel = 'text-xs font-bold uppercase tracking-widest text-navy-400'

const claseBtnPrincipal =
  'inline-flex items-center gap-2 rounded-xl bg-pineapple-400 px-4 py-2 text-sm font-bold text-navy-950 transition-colors hover:bg-pineapple-500 disabled:opacity-60'

const claseBtnAccion =
  'rounded-lg border border-navy-200 px-2.5 py-1 text-[11px] font-semibold text-navy-600 transition-colors hover:bg-navy-50 disabled:opacity-40'

const ClaseChip = ({ estado }: { estado: string }) => {
  const mapa: Record<string, string> = {
    ACTIVA: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
    ABIERTO: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
    CONTABILIZADO: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
    CERRADO: 'bg-navy-50 text-navy-500 ring-1 ring-navy-200',
    ANULADO: 'bg-red-50 text-red-600 ring-1 ring-red-200',
    BORRADOR: 'bg-pineapple-50 text-pineapple-700 ring-1 ring-pineapple-200',
  }
  return (
    <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${mapa[estado] ?? 'bg-navy-50 text-navy-600 ring-1 ring-navy-200'}`}>
      {estado}
    </span>
  )
}

const bs = (valor: number | string | null | undefined) =>
  Number(valor ?? 0).toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const fecha = (valor: string | null) =>
  valor ? new Date(`${valor}T00:00:00`).toLocaleDateString('es-BO', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

const EtiquetaCargando = () => (
  <p className="text-sm text-navy-500">Cargando información contable…</p>
)

const EtiquetaError = ({ mensaje }: { mensaje?: string }) => (
  <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600 ring-1 ring-red-200">
    {mensaje ?? 'No se pudo cargar la información contable.'}
  </p>
)

/* ------------------------------------------------------------------ */
/* PLAN DE CUENTAS (con adicionar / editar / dar de baja)              */
/* ------------------------------------------------------------------ */
interface ModalCuenta {
  modo: 'crear' | 'editar'
  cuenta: CuentaContable | null
}

export function PlanCuentasModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [datos, setDatos] = useState<PlanCuentasRespuesta | null>(null)

  const [modal, setModal] = useState<ModalCuenta | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [baja, setBaja] = useState<CuentaContable | null>(null)

  const [config, setConfig] = useState<{ niveles: number; patron: string; definido: boolean } | null>(null)
  const [modalNiveles, setModalNiveles] = useState(false)
  const [nivelesElegidos, setNivelesElegidos] = useState(4)
  const [guardandoNiveles, setGuardandoNiveles] = useState(false)

  const [modalPiso, setModalPiso] = useState(false)
  const [guardandoPiso, setGuardandoPiso] = useState(false)
  const [pisoPadreId, setPisoPadreId] = useState('')
  const [pisoNombre, setPisoNombre] = useState('')
  const [pisoDescripcion, setPisoDescripcion] = useState('')
  const [pisoMovimientos, setPisoMovimientos] = useState(true)

  useEffect(() => {
    if (!token) return
    obtenerConfiguracionContable(token)
      .then((r) => {
        setConfig({ niveles: r.niveles, patron: r.patron, definido: r.definido })
        setNivelesElegidos(r.niveles)
      })
      .catch(() => undefined)
  }, [token])

  const guardarNiveles = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!token) return
    setGuardandoNiveles(true)
    guardarConfiguracionContable(token, nivelesElegidos)
      .then((r) => {
        setConfig({ niveles: r.niveles, patron: r.patron, definido: true })
        setModalNiveles(false)
        setAviso(r.message)
      })
      .catch((ex: unknown) => setAviso(ex instanceof Error ? ex.message : 'No se pudo guardar la configuración.'))
      .finally(() => setGuardandoNiveles(false))
  }

  const recargar = (tokenActual: string) => {
    listarPlanCuentas(tokenActual)
      .then((r) => setDatos(r))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : undefined))
  }

  const reiniciarPiso = () => {
    setPisoPadreId('')
    setPisoNombre('')
    setPisoDescripcion('')
    setPisoMovimientos(true)
  }

  const guardarPiso = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const padre = (datos?.cuentas ?? []).find((c) => String(c.cuenta_id) === pisoPadreId)
    if (!token || !padre) return
    setGuardandoPiso(true)
    crearCuenta(token, {
      codigo: siguienteCodigo(padre, datos?.cuentas ?? []),
      nombre: pisoNombre.trim(),
      descripcion: pisoDescripcion.trim() || null,
      cuenta_padre_id: padre.cuenta_id,
      tipo_cuenta: null,
      permite_movimientos: pisoMovimientos,
    })
      .then((r) => {
        setModalPiso(false)
        reiniciarPiso()
        setAviso(r.message)
        recargar(token)
      })
      .catch((ex: unknown) => setAviso(ex instanceof Error ? ex.message : 'No se pudo añadir el nuevo piso.'))
      .finally(() => setGuardandoPiso(false))
  }

  useEffect(() => {
    let vigente = true
    if (!token) return
    listarPlanCuentas(token)
      .then((r) => { if (vigente) setDatos(r) })
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : undefined) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [token])

  const guardarCuenta = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!token || !modal) return
    const formulario = new FormData(e.currentTarget)
    const padre = formulario.get('cuenta_padre_id') as string
    const cuerpo: Parameters<typeof crearCuenta>[1] = {
      codigo: String(formulario.get('codigo') ?? '').trim(),
      nombre: String(formulario.get('nombre') ?? '').trim(),
      descripcion: String(formulario.get('descripcion') ?? '').trim() || null,
      cuenta_padre_id: padre ? Number(padre) : null,
      tipo_cuenta: padre ? null : String(formulario.get('tipo_cuenta') ?? ''),
      permite_movimientos: formulario.get('permite_movimientos') === 'on',
    }
    setGuardando(true)
    const promesa = modal.modo === 'crear'
      ? crearCuenta(token, cuerpo)
      : editarCuenta(token, (modal.cuenta as CuentaContable).cuenta_id, {
          nombre: cuerpo.nombre,
          descripcion: cuerpo.descripcion,
          estado: 'ACTIVA',
        })
    promesa
      .then((r) => {
        setModal(null)
        setAviso(r.message)
        recargar(token)
      })
      .catch((ex: unknown) => setAviso(ex instanceof Error ? ex.message : 'No se pudo guardar la cuenta.'))
      .finally(() => setGuardando(false))
  }

  const confirmarBaja = () => {
    if (!token || !baja) return
    setGuardando(true)
    darDeBajaCuenta(token, baja.cuenta_id)
      .then((r) => {
        setBaja(null)
        setAviso(r.message)
        recargar(token)
      })
      .catch((ex: unknown) => setAviso(ex instanceof Error ? ex.message : 'No se pudo dar de baja la cuenta.'))
      .finally(() => setGuardando(false))
  }

  const orden: Record<string, number> = { ACTIVO: 1, PASIVO: 2, PATRIMONIO: 3, INGRESO: 4, GASTO: 5 }
  const totales = Object.entries(datos?.totales ?? {})
    .sort(([a], [b]) => (orden[a] ?? 9) - (orden[b] ?? 9))

  const sangria = (nivel: number) => ({ paddingLeft: `${(nivel - 1) * 18}px` })

  const padresPiso = (datos?.cuentas ?? []).filter((c) => !c.permite_movimientos && c.estado === 'ACTIVA')
  const padrePiso = padresPiso.find((c) => String(c.cuenta_id) === pisoPadreId) ?? null
  const codigoPiso = padrePiso ? siguienteCodigo(padrePiso, datos?.cuentas ?? []) : ''

  return (
    <PanelBase module={module}>
      {aviso && (
        <p className="rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700 ring-1 ring-emerald-200" role="status">
          {aviso}
        </p>
      )}
      {cargando ? <EtiquetaCargando /> : error ? <EtiquetaError mensaje={error} /> : datos && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-navy-500">
              Las agrupadoras organizan el plan; las cuentas de movimiento registran asientos.
              {config?.definido && (
                <span className="ml-1 font-semibold text-navy-700">
                  Niveles: {config.niveles} ({config.patron}).
                </span>
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={claseBtnAccion} onClick={() => setModalPiso(true)}>
                <Icon name="plus" className="h-4 w-4" /> Añadir nuevo piso
              </button>
              {config?.definido && (
                <button type="button" className={claseBtnAccion} onClick={() => setModalNiveles(true)}>
                  Niveles contables
                </button>
              )}
              <button type="button" className={claseBtnPrincipal} onClick={() => setModal({ modo: 'crear', cuenta: null })}>
                <Icon name="plus" className="h-4 w-4" /> Adicionar cuenta
              </button>
            </div>
          </div>
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {totales.map(([tipo, monto]) => (
              <div key={tipo} className={claseCard}>
                <p className="text-xs font-bold uppercase tracking-widest text-navy-400">{tipo}</p>
                <p className="mt-2 text-xl font-bold tabular-nums text-navy-950">
                  Bs {bs(monto)}
                </p>
              </div>
            ))}
          </section>
          <section className="rounded-2xl bg-white shadow-sm ring-1 ring-navy-100">
            <div className="overflow-x-auto">
              <table className={claseTabla}>
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Cuenta</th>
                    <th>Tipo</th>
                    <th className="text-right!">Saldo (Bs)</th>
                    <th className="text-center!">Estado</th>
                    <th className="text-right!">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {datos.cuentas.map((cuenta: CuentaContable) => (
                    <tr key={cuenta.cuenta_id} className="transition-colors hover:bg-pineapple-50/40">
                      <td className="font-mono text-xs font-semibold text-navy-600" style={sangria(cuenta.nivel)}>{cuenta.codigo}</td>
                      <td className="text-navy-900">
                        <span className={cuenta.nivel === 1 ? 'font-bold' : cuenta.permite_movimientos ? 'font-medium' : 'font-semibold'}>
                          {cuenta.nombre}
                        </span>
                      </td>
                      <td className="text-navy-600">{cuenta.tipo_cuenta}</td>
                      <td className="text-right tabular-nums font-semibold text-navy-900">{cuenta.saldo !== null ? bs(cuenta.saldo) : '—'}</td>
                      <td className="text-center"><ClaseChip estado={cuenta.estado} /></td>
                      <td className="text-right">
                        <span className="flex justify-end gap-1.5">
                          <button type="button" className={claseBtnAccion} onClick={() => setModal({ modo: 'editar', cuenta })}>Editar</button>
                          <button
                            type="button"
                            className={claseBtnAccion}
                            disabled={cuenta.nivel === 1 || cuenta.estado !== 'ACTIVA'}
                            title={cuenta.nivel === 1 ? 'Las agrupadoras mayores no se dan de baja' : 'Dar de baja'}
                            onClick={() => setBaja(cuenta)}
                          >
                            Baja
                          </button>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {modal && (
        <FormDrawer
          titulo={modal.modo === 'crear' ? 'Adicionar cuenta' : 'Editar cuenta'}
          subtitulo={modal.cuenta ? `${modal.cuenta.codigo} · ${modal.cuenta.nombre}` : 'Nueva cuenta del plan contable.'}
          textoEnviar={modal.modo === 'crear' ? 'Crear cuenta' : 'Guardar cambios'}
          enviando={guardando}
          ancho="lg"
          onClose={() => setModal(null)}
          onSubmit={guardarCuenta}
        >
          <div className="space-y-4">
            <div>
              <label className={claseLabel} htmlFor="cuenta-codigo">Código</label>
              <input
                id="cuenta-codigo"
                name="codigo"
                defaultValue={modal.cuenta?.codigo ?? ''}
                pattern="[0-9]([0-9-])*"
                title="Solo dígitos y guiones (ej. 1-01-003)"
                required
                disabled={modal.modo === 'editar'}
                placeholder="Ej. 1-01-003"
                className={`${claseInput} font-mono ${modal.modo === 'editar' ? 'bg-navy-50 text-navy-400' : ''}`}
              />
              <p className="mt-1 text-[11px] text-navy-400">
                {modal.modo === 'editar' ? 'El código no se puede modificar.' : 'Hijas de una agrupadora: debe iniciar con el código del padre (ej. 1-01-…).'}
              </p>
            </div>
            <div>
              <label className={claseLabel} htmlFor="cuenta-padre">Cuenta padre (agrupadora)</label>
              <select
                id="cuenta-padre"
                name="cuenta_padre_id"
                defaultValue={modal.cuenta?.cuenta_padre_id ?? ''}
                disabled={modal.modo === 'editar'}
                className={`${claseInput} ${modal.modo === 'editar' ? 'bg-navy-50 text-navy-400' : ''}`}
              >
                <option value="">— Nivel 1 (mayor: ACTIVO, PASIVO, …) —</option>
                {(datos?.cuentas ?? [])
                  .filter((c) => !c.permite_movimientos && c.estado === 'ACTIVA' && c.nivel >= 2)
                  .map((c) => (
                    <option key={c.cuenta_id} value={c.cuenta_id}>{c.codigo} · {c.nombre}</option>
                  ))}
              </select>
            </div>
            <div>
              <label className={claseLabel} htmlFor="cuenta-nombre">Nombre</label>
              <input
                id="cuenta-nombre"
                name="nombre"
                defaultValue={modal.cuenta?.nombre ?? ''}
                required
                maxLength={120}
                placeholder="Ej. Caja y Bancos"
                className={claseInput}
              />
            </div>
            <div>
              <label className={claseLabel} htmlFor="cuenta-descripcion">Descripción</label>
              <textarea
                id="cuenta-descripcion"
                name="descripcion"
                defaultValue={modal.cuenta?.descripcion ?? ''}
                maxLength={255}
                rows={2}
                placeholder="Opcional"
                className={claseInput}
              />
            </div>
            {!modal.cuenta && (
              <>
                <div>
                  <label className={claseLabel} htmlFor="cuenta-tipo">Tipo (solo nivel 1)</label>
                  <select id="cuenta-tipo" name="tipo_cuenta" className={claseInput} defaultValue="">
                    <option value="">— Solo si es nivel 1 —</option>
                    {['ACTIVO', 'PASIVO', 'PATRIMONIO', 'INGRESO', 'GASTO'].map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2 text-sm text-navy-700">
                  <input
                    type="checkbox"
                    name="permite_movimientos"
                    defaultChecked
                    className="h-4 w-4 rounded border-navy-300 text-pineapple-500 focus:ring-pineapple-300"
                  />
                  Permite movimientos (cuenta de asientos)
                </label>
              </>
            )}
            {modal.cuenta && (
              <p className="rounded-xl bg-navy-50 px-4 py-2.5 text-xs text-navy-500">
                Tipo {modal.cuenta.tipo_cuenta} · Naturaleza {modal.cuenta.naturaleza} · Nivel {modal.cuenta.nivel}.
                Para desactivar una cuenta usa “Baja”.
              </p>
            )}
          </div>
        </FormDrawer>
      )}

      {modalPiso && (
        <FormDrawer
          titulo="Añadir nuevo piso"
          subtitulo="Crea una cuenta en el siguiente nivel; el código se genera automáticamente."
          textoEnviar="Crear piso"
          enviando={guardandoPiso}
          ancho="lg"
          onClose={() => { setModalPiso(false); reiniciarPiso() }}
          onSubmit={guardarPiso}
        >
          <div className="space-y-4">
            <div>
              <label className={claseLabel} htmlFor="piso-padre">Cuenta padre (agrupadora)</label>
              <select
                id="piso-padre"
                required
                value={pisoPadreId}
                onChange={(e) => setPisoPadreId(e.target.value)}
                className={claseInput}
              >
                <option value="">— Selecciona la cuenta de la que colgará el nuevo piso —</option>
                {padresPiso.map((c) => (
                  <option key={c.cuenta_id} value={c.cuenta_id}>
                    {c.codigo} · {c.nombre} (nivel {c.nivel})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-navy-400">
                Solo se listan cuentas agrupadoras activas. El nuevo piso quedará un nivel debajo.
              </p>
            </div>
            <div className="rounded-xl bg-navy-50 px-4 py-3">
              <p className="text-xs font-bold uppercase tracking-widest text-navy-500">Código generado</p>
              <p className="mt-1 font-mono text-lg font-bold text-navy-900">
                {codigoPiso || '—'}
              </p>
              <p className="mt-1 text-[11px] text-navy-500">
                {padrePiso
                  ? `Siguiente hijo de ${padrePiso.codigo} · ${padrePiso.nombre}.`
                  : 'Selecciona una cuenta padre para calcular el código.'}
              </p>
            </div>
            <div>
              <label className={claseLabel} htmlFor="piso-nombre">Nombre</label>
              <input
                id="piso-nombre"
                required
                maxLength={120}
                value={pisoNombre}
                onChange={(e) => setPisoNombre(e.target.value)}
                placeholder="Ej. Caja y Bancos"
                className={claseInput}
              />
            </div>
            <div>
              <label className={claseLabel} htmlFor="piso-descripcion">Descripción</label>
              <textarea
                id="piso-descripcion"
                maxLength={255}
                rows={2}
                value={pisoDescripcion}
                onChange={(e) => setPisoDescripcion(e.target.value)}
                placeholder="Opcional"
                className={claseInput}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-navy-700">
              <input
                type="checkbox"
                checked={pisoMovimientos}
                onChange={(e) => setPisoMovimientos(e.target.checked)}
                className="h-4 w-4 rounded border-navy-300 text-pineapple-500 focus:ring-pineapple-300"
              />
              Permite movimientos (cuenta de asientos)
            </label>
          </div>
        </FormDrawer>
      )}

      {modalNiveles && (
        <FormDrawer
          titulo="Niveles contables"
          subtitulo="Define la profundidad del código para las NUEVAS cuentas. Las cuentas existentes no se modifican."
          textoEnviar="Guardar niveles"
          enviando={guardandoNiveles}
          ancho="lg"
          onClose={() => setModalNiveles(false)}
          onSubmit={guardarNiveles}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {[2, 3, 4, 5, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setNivelesElegidos(n)}
                  className={`rounded-xl border px-3 py-3 text-center transition ${
                    nivelesElegidos === n
                      ? 'border-pineapple-400 bg-pineapple-50 text-navy-900 ring-2 ring-pineapple-200'
                      : 'border-navy-200 bg-white text-navy-600 hover:bg-navy-50'
                  }`}
                >
                  <span className="block text-lg font-bold tabular-nums">{n}</span>
                  <span className="text-[11px] font-semibold uppercase tracking-widest">niveles</span>
                </button>
              ))}
            </div>
            <div className="rounded-xl bg-navy-50 p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-navy-500">Así quedará la jerarquía</p>
              <ul className="mt-3 space-y-1.5 font-mono text-sm text-navy-800">
                {ejemploNiveles(nivelesElegidos).map((codigo, i) => (
                  <li key={codigo} style={{ paddingLeft: `${i * 16}px` }}>
                    <span className="mr-2 text-[11px] font-sans font-bold uppercase text-navy-400">N{i + 1}</span>
                    {codigo}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-navy-500">
                Patrón: <strong>{PATRONES_NIVEL[nivelesElegidos]}</strong>. El nivel máximo permitido será {nivelesElegidos}.
              </p>
            </div>
            <p className="rounded-xl bg-pineapple-50 px-4 py-2.5 text-xs text-pineapple-800 ring-1 ring-pineapple-200">
              Solo se aplica al crear cuentas nuevas de esta empresa. El plan actual y los comprobantes siguen intactos.
            </p>
          </div>
        </FormDrawer>
      )}

      {baja && (
        <ConfirmDialog
          titulo="Dar de baja cuenta"
          subtitulo={`${baja.codigo} · ${baja.nombre}`}
          textoConfirmar="Dar de baja"
          procesando={guardando}
          onClose={() => setBaja(null)}
          onConfirm={confirmarBaja}
        >
          <p>
            La cuenta quedará <strong>INACTIVA</strong> y no podrá usarse en nuevos asientos.
            El historial contable se conserva (no se borra nada).
          </p>
        </ConfirmDialog>
      )}
    </PanelBase>
  )
}

/* ------------------------------------------------------------------ */
/* LIBRO CONTABLE                                                      */
/* ------------------------------------------------------------------ */
export function LibroContableModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [datos, setDatos] = useState<LibroRespuesta | null>(null)

  useEffect(() => {
    let vigente = true
    if (!token) return
    listarLibro(token)
      .then((r) => { if (vigente) setDatos(r) })
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : undefined) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [token])

  return (
    <PanelBase module={module}>
      {cargando ? <EtiquetaCargando /> : error ? <EtiquetaError mensaje={error} /> : datos && (
        <>
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {datos.libros.map((libro) => (
              <article key={libro.codigo} className={claseCard}>
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-50 text-navy-500 ring-1 ring-navy-100">
                    <Icon name="book" className="h-4.5 w-4.5" />
                  </span>
                  <ClaseChip estado="CONTABILIZADO" />
                </div>
                <p className="mt-3 text-sm font-bold text-navy-900">{libro.titulo}</p>
                <p className="mt-0.5 text-xs text-navy-500">{libro.detalle}</p>
              </article>
            ))}
          </section>
          <section className="rounded-2xl bg-white shadow-sm ring-1 ring-navy-100">
            <header className="border-b border-navy-100 px-5 py-3.5">
              <h2 className="text-xs font-bold uppercase tracking-widest text-navy-500">Libro diario — comprobantes contabilizados</h2>
            </header>
            <div className="overflow-x-auto">
              <table className={claseTabla}>
                <thead>
                  <tr>
                    <th>Comprobante</th>
                    <th>Fecha</th>
                    <th>Periodo</th>
                    <th>Glosa</th>
                    <th>Cuenta</th>
                    <th className="text-right!">Debe</th>
                    <th className="text-right!">Haber</th>
                  </tr>
                </thead>
                <tbody>
                  {datos.diario.map((linea, i) => (
                    <tr key={`${linea.comprobante_id}-${linea.numero_linea}-${i}`} className="transition-colors hover:bg-pineapple-50/40">
                      <td className="font-mono text-xs font-semibold text-navy-600">{linea.numero_comprobante}</td>
                      <td className="tabular-nums text-navy-600">{fecha(linea.fecha_comprobante)}</td>
                      <td className="text-navy-500">{linea.periodo_nombre}</td>
                      <td className="text-navy-700">{linea.glosa_comprobante}</td>
                      <td className="text-navy-800">
                        <span className="font-mono text-xs font-semibold text-navy-600">{linea.cuenta_codigo}</span>{' '}
                        {linea.cuenta_nombre}
                      </td>
                      <td className="text-right tabular-nums text-navy-900">{Number(linea.debe) ? bs(linea.debe) : '—'}</td>
                      <td className="text-right tabular-nums text-navy-900">{Number(linea.haber) ? bs(linea.haber) : '—'}</td>
                    </tr>
                  ))}
                  {datos.diario.length === 0 && (
                    <tr><td colSpan={7} className="text-center text-navy-400">Sin movimientos contabilizados.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
          <section className="rounded-2xl bg-white shadow-sm ring-1 ring-navy-100">
            <header className="border-b border-navy-100 px-5 py-3.5">
              <h2 className="text-xs font-bold uppercase tracking-widest text-navy-500">Libro mayor — saldos por cuenta</h2>
            </header>
            <div className="overflow-x-auto">
              <table className={claseTabla}>
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Cuenta</th>
                    <th className="text-right!">Total debe</th>
                    <th className="text-right!">Total haber</th>
                    <th className="text-right!">Saldo</th>
                  </tr>
                </thead>
                <tbody>
                  {datos.mayor.map((c) => (
                    <tr key={c.cuenta_codigo} className="transition-colors hover:bg-pineapple-50/40">
                      <td className="font-mono text-xs font-semibold text-navy-600">{c.cuenta_codigo}</td>
                      <td className="font-medium text-navy-900">{c.cuenta_nombre}</td>
                      <td className="text-right tabular-nums text-navy-600">{bs(c.total_debe)}</td>
                      <td className="text-right tabular-nums text-navy-600">{bs(c.total_haber)}</td>
                      <td className="text-right tabular-nums font-semibold text-navy-900">{bs(c.saldo)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </PanelBase>
  )
}

/* ------------------------------------------------------------------ */
/* PERIODOS CONTABLES (con abrir / cerrar)                             */
/* ------------------------------------------------------------------ */
export function PeriodosContablesModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [datos, setDatos] = useState<PeriodosRespuesta | null>(null)

  const [modalAbrir, setModalAbrir] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [cerrar, setCerrar] = useState<PeriodosRespuesta['periodos'][number] | null>(null)

  const recargar = (tokenActual: string) => {
    listarPeriodos(tokenActual)
      .then((r) => setDatos(r))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : undefined))
  }

  useEffect(() => {
    let vigente = true
    if (!token) return
    listarPeriodos(token)
      .then((r) => { if (vigente) setDatos(r) })
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : undefined) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [token])

  const abrirPeriodo = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!token) return
    const formulario = new FormData(e.currentTarget)
    setGuardando(true)
    crearPeriodo(token, {
      nombre: String(formulario.get('nombre') ?? '').trim(),
      fecha_inicio: String(formulario.get('fecha_inicio') ?? ''),
      fecha_fin: String(formulario.get('fecha_fin') ?? ''),
    })
      .then((r) => {
        setModalAbrir(false)
        setAviso(r.message)
        recargar(token)
      })
      .catch((ex: unknown) => setAviso(ex instanceof Error ? ex.message : 'No se pudo abrir el periodo.'))
      .finally(() => setGuardando(false))
  }

  const confirmarCerrar = () => {
    if (!token || !cerrar) return
    setGuardando(true)
    cerrarPeriodo(token, cerrar.periodo_id)
      .then((r) => {
        setCerrar(null)
        setAviso(r.message)
        recargar(token)
      })
      .catch((ex: unknown) => setAviso(ex instanceof Error ? ex.message : 'No se pudo cerrar el periodo.'))
      .finally(() => setGuardando(false))
  }

  return (
    <PanelBase module={module}>
      {aviso && (
        <p className="rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700 ring-1 ring-emerald-200" role="status">
          {aviso}
        </p>
      )}
      {cargando ? <EtiquetaCargando /> : error ? <EtiquetaError mensaje={error} /> : datos && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-navy-500">
              Un periodo cerrado congela sus comprobantes; solo se cierra si no tiene borradores pendientes.
            </p>
            <button type="button" className={claseBtnPrincipal} onClick={() => setModalAbrir(true)}>
              <Icon name="plus" className="h-4 w-4" /> Abrir periodo
            </button>
          </div>
          <section className="grid gap-4 sm:grid-cols-3">
            <div className={claseCard}>
              <p className="text-xs font-bold uppercase tracking-widest text-navy-400">Periodo abierto</p>
              <p className="mt-2 text-xl font-bold text-emerald-600">{datos.resumen.abierto ?? 'Ninguno'}</p>
            </div>
            <div className={claseCard}>
              <p className="text-xs font-bold uppercase tracking-widest text-navy-400">Periodos cerrados</p>
              <p className="mt-2 text-xl font-bold tabular-nums text-navy-950">{datos.resumen.cerrados}</p>
            </div>
            <div className={claseCard}>
              <p className="text-xs font-bold uppercase tracking-widest text-navy-400">Empresas con periodos</p>
              <p className="mt-2 text-xl font-bold tabular-nums text-navy-950">{datos.periodos.length}</p>
            </div>
          </section>
          <section className="rounded-2xl bg-white shadow-sm ring-1 ring-navy-100">
            <div className="overflow-x-auto">
              <table className={claseTabla}>
                <thead>
                  <tr>
                    <th>Periodo</th>
                    <th>Empresa</th>
                    <th>Vigencia</th>
                    <th>Estado</th>
                    <th className="text-right!">Comprobantes</th>
                    <th className="text-right!">Cuadratura</th>
                    <th className="text-right!">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {datos.periodos.map((p) => {
                    const cuad = datos.cuadratura.find((c) => c.periodo_id === p.periodo_id)
                    return (
                      <tr key={p.periodo_id} className="transition-colors hover:bg-pineapple-50/40">
                        <td className="font-semibold text-navy-900">{p.nombre}</td>
                        <td className="text-navy-600">{p.razon_social}</td>
                        <td className="tabular-nums text-navy-500">{fecha(p.fecha_inicio)} — {fecha(p.fecha_fin)}</td>
                        <td><ClaseChip estado={p.estado} /></td>
                        <td className="text-right tabular-nums text-navy-600">{cuad?.comprobantes_contabilizados ?? 0}</td>
                        <td className="text-right tabular-nums text-emerald-600">{cuad ? bs(cuad.cuadratura) : '—'}</td>
                        <td className="text-right">
                          <button
                            type="button"
                            className={claseBtnAccion}
                            disabled={p.estado !== 'ABIERTO'}
                            title={p.estado === 'ABIERTO' ? 'Cerrar periodo' : 'Periodo ya cerrado'}
                            onClick={() => setCerrar(p)}
                          >
                            Cerrar
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {modalAbrir && (
        <FormDrawer
          titulo="Abrir periodo contable"
          subtitulo="Vigencia en la que se registran los comprobantes."
          textoEnviar="Abrir periodo"
          enviando={guardando}
          ancho="md"
          onClose={() => setModalAbrir(false)}
          onSubmit={abrirPeriodo}
        >
          <div className="space-y-4">
            <div>
              <label className={claseLabel} htmlFor="periodo-nombre">Nombre</label>
              <input id="periodo-nombre" name="nombre" required maxLength={60} placeholder="Ej. Ejercicio 2027" className={claseInput} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={claseLabel} htmlFor="periodo-inicio">Inicio</label>
                <input id="periodo-inicio" name="fecha_inicio" type="date" required className={claseInput} />
              </div>
              <div>
                <label className={claseLabel} htmlFor="periodo-fin">Fin</label>
                <input id="periodo-fin" name="fecha_fin" type="date" required className={claseInput} />
              </div>
            </div>
            <p className="rounded-xl bg-navy-50 px-4 py-2.5 text-xs text-navy-500">
              La base rechaza periodos que se solapen con otro de la misma empresa.
            </p>
          </div>
        </FormDrawer>
      )}

      {cerrar && (
        <ConfirmDialog
          titulo="Cerrar periodo"
          subtitulo={`${cerrar.nombre} · ${fecha(cerrar.fecha_inicio)} — ${fecha(cerrar.fecha_fin)}`}
          textoConfirmar="Cerrar periodo"
          procesando={guardando}
          onClose={() => setCerrar(null)}
          onConfirm={confirmarCerrar}
        >
          <p>
            El periodo quedará <strong>CERRADO</strong>: ningún comprobante nuevo podrá registrarse
            dentro de su vigencia. Esta acción no se puede revertir desde la interfaz.
          </p>
        </ConfirmDialog>
      )}
    </PanelBase>
  )
}

/* ------------------------------------------------------------------ */
/* COMPROBANTES — registro, contabilización y anulación                */
/* ------------------------------------------------------------------ */
interface LineaAsiento {
  cuenta_id: number | ''
  descripcion: string
  debe: string
  haber: string
}

const LINEA_VACIA: LineaAsiento = { cuenta_id: '', descripcion: '', debe: '', haber: '' }

export function ComprobantesModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [datos, setDatos] = useState<ComprobantesRespuesta | null>(null)
  const [cuentas, setCuentas] = useState<CuentaContable[]>([])

  const [modalCmp, setModalCmp] = useState<'crear' | 'editar' | null>(null)
  const [editandoId, setEditandoId] = useState<number | null>(null)
  const [cabecera, setCabecera] = useState<{
    tipo_comprobante_id: number
    numero: string
    fecha: string
    glosa: string
    descripcion_asiento: string
  } | null>(null)
  const [lineas, setLineas] = useState<LineaAsiento[]>([{ ...LINEA_VACIA }, { ...LINEA_VACIA }])
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)

  const [modoBusqueda, setModoBusqueda] = useState<ModoBusquedaComprobante>('palabra')
  const [textoBusqueda, setTextoBusqueda] = useState('')
  const [capitulo, setCapitulo] = useState<number[]>([])
  const [filtros, setFiltros] = useState<FiltrosComprobantes>({})

  const [contabilizar, setContabilizar] = useState<ComprobantesRespuesta['comprobantes'][number] | null>(null)
  const [anular, setAnular] = useState<ComprobantesRespuesta['comprobantes'][number] | null>(null)

  const recargar = (tokenActual: string, filtrosActuales: FiltrosComprobantes = filtros) => {
    listarComprobantes(tokenActual, filtrosActuales)
      .then((r) => setDatos(r))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : undefined))
  }

  useEffect(() => {
    let vigente = true
    if (!token) return
    Promise.all([listarComprobantes(token), listarPlanCuentas(token).catch(() => null)])
      .then(([comprobantes, plan]) => {
        if (!vigente) return
        setDatos(comprobantes)
        if (plan) setCuentas(plan.cuentas)
      })
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : undefined) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [token])

  const cuentasMovimiento = cuentas.filter((c) => c.permite_movimientos && c.estado === 'ACTIVA')

  const opcionesCapitulo = (nivel: number): CuentaContable[] => {
    const padreId = nivel === 1 ? null : capitulo[nivel - 2]
    if (nivel > 1 && padreId === undefined) return []
    return cuentas.filter((c) => c.nivel === nivel && c.estado === 'ACTIVA' && (nivel === 1 || c.cuenta_padre_id === padreId))
  }

  const aplicarBusqueda = (e?: FormEvent<HTMLFormElement>) => {
    e?.preventDefault()
    if (!token) return
    if (modoBusqueda === 'capitulo') {
      const cuentaId = capitulo[capitulo.length - 1]
      if (!cuentaId) {
        setAviso('Selecciona al menos una cuenta en la jerarquía para buscar por capítulo.')
        return
      }
      const nuevos: FiltrosComprobantes = { modo: 'capitulo', cuenta_id: cuentaId }
      setFiltros(nuevos)
      recargar(token, nuevos)
      return
    }
    const nuevos: FiltrosComprobantes = { modo: modoBusqueda, q: textoBusqueda.trim() }
    setFiltros(nuevos)
    recargar(token, nuevos)
  }

  const limpiarBusqueda = () => {
    if (!token) return
    setTextoBusqueda('')
    setCapitulo([])
    setFiltros({})
    recargar(token, {})
  }

  const totalDebe = lineas.reduce((s, l) => s + (parseFloat(l.debe) || 0), 0)
  const totalHaber = lineas.reduce((s, l) => s + (parseFloat(l.haber) || 0), 0)
  const cuadra = lineas.length >= 2 && Math.abs(totalDebe - totalHaber) <= 0.005 && totalDebe > 0

  const actualizarLinea = (i: number, cambio: Partial<LineaAsiento>) => {
    setLineas((prev) => prev.map((l, j) => (j === i ? { ...l, ...cambio } : l)))
  }

  const abrirCrear = () => {
    setEditandoId(null)
    setCabecera(null)
    setLineas([{ ...LINEA_VACIA }, { ...LINEA_VACIA }])
    setModalCmp('crear')
  }

  const abrirEditar = (c: ComprobantesRespuesta['comprobantes'][number]) => {
    if (!token) return
    setGuardando(true)
    setAviso(null)
    detalleComprobante(token, c.comprobante_id)
      .then((d) => {
        setEditandoId(d.comprobante.comprobante_id)
        setCabecera({
          tipo_comprobante_id: d.comprobante.tipo_comprobante_id,
          numero: d.comprobante.numero,
          fecha: d.comprobante.fecha.slice(0, 10),
          glosa: d.comprobante.glosa,
          descripcion_asiento: d.descripcion_asiento ?? '',
        })
        setLineas(
          d.lineas.map((l) => ({
            cuenta_id: Number(l.cuenta_id),
            descripcion: l.descripcion ?? '',
            debe: Number(l.debe) > 0 ? String(Number(l.debe)) : '',
            haber: Number(l.haber) > 0 ? String(Number(l.haber)) : '',
          })),
        )
        setModalCmp('editar')
      })
      .catch((ex: unknown) => setAviso(ex instanceof Error ? ex.message : 'No se pudo cargar el comprobante.'))
      .finally(() => setGuardando(false))
  }

  const guardarComprobante = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!token || !cuadra) return
    const formulario = new FormData(e.currentTarget)
    const cuerpo = {
      tipo_comprobante_id: Number(formulario.get('tipo_comprobante_id')),
      numero: String(formulario.get('numero') ?? '').trim(),
      fecha: String(formulario.get('fecha') ?? ''),
      glosa: String(formulario.get('glosa') ?? '').trim(),
      descripcion_asiento: String(formulario.get('descripcion_asiento') ?? '').trim() || null,
      lineas: lineas.map((l, i) => ({
        cuenta_id: Number(l.cuenta_id),
        numero_linea: i + 1,
        descripcion: l.descripcion.trim() || null,
        debe: parseFloat(l.debe) || 0,
        haber: parseFloat(l.haber) || 0,
      })),
    }
    const editando = modalCmp === 'editar' && editandoId !== null
    setGuardando(true)
    const promesa = editando
      ? editarComprobante(token, editandoId as number, cuerpo)
      : crearComprobante(token, cuerpo)
    promesa
      .then((r) => {
        setModalCmp(null)
        setEditandoId(null)
        setCabecera(null)
        setLineas([{ ...LINEA_VACIA }, { ...LINEA_VACIA }])
        setAviso(r.message)
        recargar(token)
      })
      .catch((ex: unknown) => setAviso(ex instanceof Error ? ex.message : 'No se pudo guardar el comprobante.'))
      .finally(() => setGuardando(false))
  }

  const accionContabilizar = () => {
    if (!token || !contabilizar) return
    setGuardando(true)
    contabilizarComprobante(token, contabilizar.comprobante_id)
      .then((r) => {
        setContabilizar(null)
        setAviso(r.message)
        recargar(token)
      })
      .catch((ex: unknown) => setAviso(ex instanceof Error ? ex.message : 'No se pudo contabilizar.'))
      .finally(() => setGuardando(false))
  }

  const accionAnular = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!token || !anular) return
    const motivo = String(new FormData(e.currentTarget).get('motivo') ?? '').trim()
    setGuardando(true)
    anularComprobante(token, anular.comprobante_id, motivo)
      .then((r) => {
        setAnular(null)
        setAviso(r.message)
        recargar(token)
      })
      .catch((ex: unknown) => setAviso(ex instanceof Error ? ex.message : 'No se pudo anular.'))
      .finally(() => setGuardando(false))
  }

  return (
    <PanelBase module={module}>
      {aviso && (
        <p className="rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700 ring-1 ring-emerald-200" role="status">
          {aviso}
        </p>
      )}
      {cargando ? <EtiquetaCargando /> : error ? <EtiquetaError mensaje={error} /> : datos && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-navy-500">
              Los comprobantes nacen en BORRADOR; contabilizar valida la partida doble y congela el asiento.
            </p>
            <button type="button" className={claseBtnPrincipal} onClick={abrirCrear}>
              <Icon name="plus" className="h-4 w-4" /> Registrar comprobante
            </button>
          </div>
          <form onSubmit={aplicarBusqueda} className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-navy-100">
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label className={claseLabel} htmlFor="cmp-modo">Buscar por</label>
                <select
                  id="cmp-modo"
                  value={modoBusqueda}
                  onChange={(e) => { setModoBusqueda(e.target.value as ModoBusquedaComprobante); setCapitulo([]) }}
                  className="mt-1.5 rounded-xl border border-navy-200 bg-white px-3 py-2 text-xs font-semibold text-navy-700"
                >
                  <option value="palabra">Palabra</option>
                  <option value="numero">Número</option>
                  <option value="capitulo">Capítulo (cuenta)</option>
                </select>
              </div>
              {modoBusqueda !== 'capitulo' && (
                <div className="min-w-56 flex-1">
                  <label className={claseLabel} htmlFor="cmp-texto">{modoBusqueda === 'numero' ? 'Número' : 'Palabra'}</label>
                  <input
                    id="cmp-texto"
                    type="search"
                    value={textoBusqueda}
                    onChange={(e) => setTextoBusqueda(e.target.value)}
                    placeholder={modoBusqueda === 'numero' ? 'Ej. ING-0003' : 'Glosa o número'}
                    className={claseInput}
                  />
                </div>
              )}
              {modoBusqueda === 'capitulo' && (
                <div className="flex flex-1 flex-wrap gap-2">
                  {[1, 2, 3, 4].map((nivel) => {
                    const opciones = opcionesCapitulo(nivel)
                    if (nivel > 1 && opciones.length === 0) return null
                    return (
                      <div key={nivel} className="min-w-44 flex-1">
                        <label className={claseLabel} htmlFor={`cap-${nivel}`}>Nivel {nivel}</label>
                        <select
                          id={`cap-${nivel}`}
                          value={capitulo[nivel - 1] ?? ''}
                          onChange={(e) => {
                            const nuevo = capitulo.slice(0, nivel - 1)
                            if (e.target.value !== '') nuevo.push(Number(e.target.value))
                            setCapitulo(nuevo)
                          }}
                          className={`${claseInput} font-mono text-xs`}
                        >
                          <option value="">{nivel === 1 ? '— Mayor —' : '— Selecciona —'}</option>
                          {opciones.map((c) => (
                            <option key={c.cuenta_id} value={c.cuenta_id}>{c.codigo} · {c.nombre}</option>
                          ))}
                        </select>
                      </div>
                    )
                  })}
                </div>
              )}
              <button type="submit" className={claseBtnPrincipal}>Buscar</button>
              <button type="button" className={claseBtnAccion} onClick={limpiarBusqueda}>Limpiar</button>
            </div>
            <p className="text-[11px] text-navy-400">
              {modoBusqueda === 'capitulo'
                ? 'Selecciona padre → hijo → nieto → bisnieto para filtrar por capítulo contable.'
                : 'La búsqueda se aplica sobre los comprobantes de la empresa.'}
            </p>
          </form>
          <section className="grid gap-4 sm:grid-cols-4">
            {[
              ['Total', datos.resumen.total],
              ['Borrador', datos.resumen.borrador],
              ['Contabilizados', datos.resumen.contabilizado],
              ['Anulados', datos.resumen.anulado],
            ].map(([etiqueta, valor]) => (
              <div key={String(etiqueta)} className={claseCard}>
                <p className="text-xs font-bold uppercase tracking-widest text-navy-400">{etiqueta}</p>
                <p className="mt-2 text-xl font-bold tabular-nums text-navy-950">{valor}</p>
              </div>
            ))}
          </section>
          <section className="rounded-2xl bg-white shadow-sm ring-1 ring-navy-100">
            <div className="overflow-x-auto">
              <table className={claseTabla}>
                <thead>
                  <tr>
                    <th>Número</th>
                    <th>Tipo</th>
                    <th>Fecha</th>
                    <th>Glosa</th>
                    <th className="text-right!">Debe</th>
                    <th className="text-right!">Haber</th>
                    <th className="text-center!">Estado</th>
                    <th className="text-right!">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {datos.comprobantes.map((c) => (
                    <tr key={c.comprobante_id} className="transition-colors hover:bg-pineapple-50/40">
                      <td className="font-mono text-xs font-semibold text-navy-600">{c.numero}</td>
                      <td className="text-navy-600">{c.tipo_codigo}</td>
                      <td className="tabular-nums text-navy-600">{fecha(c.fecha)}</td>
                      <td className="max-w-[220px] truncate text-navy-700" title={c.glosa}>{c.glosa}</td>
                      <td className="text-right tabular-nums text-navy-800">{bs(c.total_debe)}</td>
                      <td className="text-right tabular-nums text-navy-800">{bs(c.total_haber)}</td>
                      <td className="text-center"><ClaseChip estado={c.estado} /></td>
                      <td className="text-right">
                        <span className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            className={claseBtnAccion}
                            disabled={c.estado !== 'BORRADOR'}
                            title={c.estado === 'BORRADOR' ? 'Editar comprobante' : 'Solo borradores'}
                            onClick={() => abrirEditar(c)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className={claseBtnAccion}
                            disabled={c.estado !== 'BORRADOR'}
                            title={c.estado === 'BORRADOR' ? 'Contabilizar (valida partida doble)' : 'Solo borradores'}
                            onClick={() => setContabilizar(c)}
                          >
                            Contabilizar
                          </button>
                          <button
                            type="button"
                            className={claseBtnAccion}
                            disabled={c.estado !== 'CONTABILIZADO'}
                            title={c.estado === 'CONTABILIZADO' ? 'Anular con motivo' : 'Solo contabilizados'}
                            onClick={() => setAnular(c)}
                          >
                            Anular
                          </button>
                        </span>
                      </td>
                    </tr>
                  ))}
                  {datos.comprobantes.length === 0 && (
                    <tr><td colSpan={8} className="text-center text-navy-400">Sin comprobantes registrados.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {modalCmp && (
        <FormDrawer
          titulo={modalCmp === 'editar' ? 'Editar comprobante' : 'Registrar comprobante'}
          subtitulo={modalCmp === 'editar' ? 'Solo comprobantes en BORRADOR.' : 'Nace en BORRADOR; se contabiliza después.'}
          textoEnviar={modalCmp === 'editar' ? 'Guardar cambios' : 'Registrar (BORRADOR)'}
          enviando={guardando}
          ancho="xl"
          onClose={() => setModalCmp(null)}
          onSubmit={guardarComprobante}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={claseLabel} htmlFor="cmp-tipo">Tipo</label>
                <select id="cmp-tipo" name="tipo_comprobante_id" required defaultValue={cabecera?.tipo_comprobante_id ?? ''} className={claseInput}>
                  {(datos?.tipos ?? []).map((t) => (
                    <option key={t.tipo_comprobante_id} value={t.tipo_comprobante_id}>{t.codigo} · {t.nombre}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={claseLabel} htmlFor="cmp-numero">Número</label>
                <input id="cmp-numero" name="numero" required maxLength={30} defaultValue={cabecera?.numero ?? ''} placeholder="Ej. ING-0003" className={`${claseInput} font-mono`} />
              </div>
            </div>
            <div>
              <label className={claseLabel} htmlFor="cmp-fecha">Fecha</label>
              <input id="cmp-fecha" name="fecha" type="date" required defaultValue={cabecera?.fecha ?? new Date().toISOString().slice(0, 10)} className={claseInput} />
              <p className="mt-1 text-[11px] text-navy-400">Debe caer dentro de un periodo ABIERTO.</p>
            </div>
            <div>
              <label className={claseLabel} htmlFor="cmp-glosa">Glosa</label>
              <input id="cmp-glosa" name="glosa" required maxLength={255} defaultValue={cabecera?.glosa ?? ''} placeholder="Motivo del comprobante" className={claseInput} />
            </div>

            <div className="rounded-xl bg-navy-50/60 p-4 ring-1 ring-navy-100">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-widest text-navy-500">Líneas del asiento</p>
                <button
                  type="button"
                  className="rounded-lg border border-navy-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-navy-600 hover:bg-navy-50"
                  onClick={() => setLineas((prev) => [...prev, { ...LINEA_VACIA }])}
                >
                  + Línea
                </button>
              </div>
              <div className="mt-3 space-y-2.5">
                {lineas.map((linea, i) => (
                  <div key={i} className="grid grid-cols-[1fr_92px_92px_28px] items-center gap-2">
                    <select
                      aria-label={`Cuenta línea ${i + 1}`}
                      value={linea.cuenta_id}
                      required
                      className="w-full rounded-lg border border-navy-200 bg-white px-2 py-2 text-xs text-navy-900 focus:border-pineapple-400 focus:outline-none"
                      onChange={(e) => actualizarLinea(i, { cuenta_id: e.target.value === '' ? '' : Number(e.target.value) })}
                    >
                      <option value="">Cuenta…</option>
                      {cuentasMovimiento.map((c) => (
                        <option key={c.cuenta_id} value={c.cuenta_id}>{c.codigo} · {c.nombre}</option>
                      ))}
                    </select>
                    <input
                      aria-label={`Debe línea ${i + 1}`}
                      type="number" min="0" step="0.01" placeholder="Debe"
                      value={linea.debe}
                      className="w-full rounded-lg border border-navy-200 bg-white px-2 py-2 text-right text-xs tabular-nums text-navy-900 focus:border-pineapple-400 focus:outline-none"
                      onChange={(e) => actualizarLinea(i, { debe: e.target.value, haber: e.target.value ? '' : linea.haber })}
                    />
                    <input
                      aria-label={`Haber línea ${i + 1}`}
                      type="number" min="0" step="0.01" placeholder="Haber"
                      value={linea.haber}
                      className="w-full rounded-lg border border-navy-200 bg-white px-2 py-2 text-right text-xs tabular-nums text-navy-900 focus:border-pineapple-400 focus:outline-none"
                      onChange={(e) => actualizarLinea(i, { haber: e.target.value, debe: e.target.value ? '' : linea.debe })}
                    />
                    <button
                      type="button"
                      aria-label={`Quitar línea ${i + 1}`}
                      disabled={lineas.length <= 2}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-navy-400 hover:bg-red-50 hover:text-red-500 disabled:opacity-30"
                      onClick={() => setLineas((prev) => prev.filter((_, j) => j !== i))}
                    >
                      <Icon name="x" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className={`mt-3 flex justify-end gap-4 rounded-lg px-3 py-2 text-xs font-bold tabular-nums ${cuadra ? 'bg-emerald-50 text-emerald-700' : 'bg-pineapple-50 text-pineapple-700'}`}>
                <span>Debe Bs {bs(totalDebe)}</span>
                <span>Haber Bs {bs(totalHaber)}</span>
                <span>{cuadra ? '✓ Partida doble cuadra' : '≠ No cuadra'}</span>
              </div>
            </div>
          </div>
        </FormDrawer>
      )}

      {contabilizar && (
        <ConfirmDialog
          titulo="Contabilizar comprobante"
          subtitulo={`${contabilizar.numero} · ${fecha(contabilizar.fecha)}`}
          textoConfirmar="Contabilizar"
          onClose={() => setContabilizar(null)}
          onConfirm={accionContabilizar}
        >
          <p>
            Se validará la partida doble del asiento. Si cuadra, el comprobante pasa a
            <strong> CONTABILIZADO</strong> y queda protegido contra modificaciones.
          </p>
        </ConfirmDialog>
      )}

      {anular && (
        <ConfirmDialog
          titulo="Anular comprobante"
          subtitulo={`${anular.numero} · ${anular.tipo_nombre}`}
          textoConfirmar="Anular"
          procesando={guardando}
          onClose={() => setAnular(null)}
          onConfirm={() => (document.getElementById('form-anular') as HTMLFormElement | null)?.requestSubmit()}
        >
          <form id="form-anular" className="space-y-3" onSubmit={accionAnular}>
            <p>
              El comprobante queda <strong>ANULADO</strong> y sus saldos se revierten del libro.
              El historial se conserva.
            </p>
            <div>
              <label className={claseLabel} htmlFor="cmp-motivo">Motivo (mínimo 10 caracteres)</label>
              <textarea
                id="cmp-motivo"
                name="motivo"
                required
                minLength={10}
                maxLength={300}
                rows={3}
                placeholder="Explica el motivo de la anulación"
                className={claseInput}
              />
            </div>
          </form>
        </ConfirmDialog>
      )}
    </PanelBase>
  )
}

/* ------------------------------------------------------------------ */
/* REPORTES CONTABLES                                                  */
/* ------------------------------------------------------------------ */
export function ReportesContablesModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [datos, setDatos] = useState<ReportesRespuesta | null>(null)

  useEffect(() => {
    let vigente = true
    if (!token) return
    listarReportesContables(token)
      .then((r) => { if (vigente) setDatos(r) })
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : undefined) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [token])

  return (
    <PanelBase module={module}>
      {cargando ? <EtiquetaCargando /> : error ? <EtiquetaError mensaje={error} /> : datos && (
        <>
          <section className="grid gap-4 sm:grid-cols-2">
            <div className={claseCard}>
              <p className="text-xs font-bold uppercase tracking-widest text-navy-400">Estado de resultados</p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-navy-950">Bs {bs(datos.resumen_resultados.resultado)}</p>
              <div className="mt-2 flex gap-4 text-xs">
                <span className="text-emerald-600">Ingresos Bs {bs(datos.resumen_resultados.ingresos)}</span>
                <span className="text-red-500">Gastos Bs {bs(datos.resumen_resultados.gastos)}</span>
              </div>
            </div>
            <div className={claseCard}>
              <p className="text-xs font-bold uppercase tracking-widest text-navy-400">Balance general</p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-navy-950">Bs {bs(datos.resumen_general.activo)}</p>
              <div className="mt-2 flex gap-4 text-xs">
                <span className="text-navy-500">Pasivo Bs {bs(datos.resumen_general.pasivo)}</span>
                <span className="text-navy-500">Patrimonio Bs {bs(datos.resumen_general.patrimonio)}</span>
              </div>
            </div>
          </section>
          <section className="rounded-2xl bg-white shadow-sm ring-1 ring-navy-100">
            <header className="border-b border-navy-100 px-5 py-3.5">
              <h2 className="text-xs font-bold uppercase tracking-widest text-navy-500">Balance de comprobación</h2>
            </header>
            <div className="overflow-x-auto">
              <table className={claseTabla}>
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Cuenta</th>
                    <th className="text-right!">Total debe</th>
                    <th className="text-right!">Total haber</th>
                    <th className="text-right!">Saldo deudor</th>
                    <th className="text-right!">Saldo acreedor</th>
                  </tr>
                </thead>
                <tbody>
                  {datos.comprobacion.map((f) => (
                    <tr key={f.cuenta_codigo} className="transition-colors hover:bg-pineapple-50/40">
                      <td className="font-mono text-xs font-semibold text-navy-600">{f.cuenta_codigo}</td>
                      <td className="font-medium text-navy-900">{f.cuenta_nombre}</td>
                      <td className="text-right tabular-nums text-navy-600">{bs(f.total_debe)}</td>
                      <td className="text-right tabular-nums text-navy-600">{bs(f.total_haber)}</td>
                      <td className="text-right tabular-nums text-navy-800">{Number(f.saldo_deudor) ? bs(f.saldo_deudor) : '—'}</td>
                      <td className="text-right tabular-nums text-navy-800">{Number(f.saldo_acreedor) ? bs(f.saldo_acreedor) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="rounded-2xl bg-white shadow-sm ring-1 ring-navy-100">
            <header className="border-b border-navy-100 px-5 py-3.5">
              <h2 className="text-xs font-bold uppercase tracking-widest text-navy-500">Estado de resultados — detalle por cuenta</h2>
            </header>
            <div className="overflow-x-auto">
              <table className={claseTabla}>
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Cuenta</th>
                    <th>Tipo</th>
                    <th className="text-right!">Monto (Bs)</th>
                  </tr>
                </thead>
                <tbody>
                  {datos.resultados.map((f) => (
                    <tr key={f.cuenta_codigo} className="transition-colors hover:bg-pineapple-50/40">
                      <td className="font-mono text-xs font-semibold text-navy-600">{f.cuenta_codigo}</td>
                      <td className="font-medium text-navy-900">{f.cuenta_nombre}</td>
                      <td className="text-navy-600">{f.tipo_cuenta}</td>
                      <td className="text-right tabular-nums font-semibold text-navy-900">{bs(f.monto)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </PanelBase>
  )
}

/* ------------------------------------------------------------------ */
/* DESCARGA DE REPORTES (CSV real generado en el cliente)              */
/* ------------------------------------------------------------------ */
function descargarCsv(nombre: string, cabeceras: string[], filas: Array<Array<string | number>>) {
  const contenido = [cabeceras.join(';'), ...filas.map((f) => f.join(';'))].join('\n')
  const blob = new Blob([`\uFEFF${contenido}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = `${nombre}.csv`
  enlace.click()
  URL.revokeObjectURL(url)
}

export function DescargaReportesModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [datos, setDatos] = useState<ReportesRespuesta | null>(null)
  const [descargando, setDescargando] = useState<string | null>(null)

  useEffect(() => {
    let vigente = true
    if (!token) return
    listarDescarga(token)
      .then((r) => { if (vigente) setDatos(r) })
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : undefined) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [token])

  const descargar = (id: string) => {
    if (!datos) return
    setDescargando(id)
    setTimeout(() => {
      if (id === 'plan-cuentas') {
        descargarCsv('balance_de_comprobacion', ['Código', 'Cuenta', 'Naturaleza', 'Debe', 'Haber', 'Saldo deudor', 'Saldo acreedor'],
          datos.comprobacion.map((f) => [f.cuenta_codigo, f.cuenta_nombre, f.naturaleza, f.total_debe, f.total_haber, f.saldo_deudor, f.saldo_acreedor]))
      } else if (id === 'libro-diario') {
        descargarCsv('estado_de_resultados', ['Código', 'Cuenta', 'Tipo', 'Monto BOB'],
          datos.resultados.map((f) => [f.cuenta_codigo, f.cuenta_nombre, f.tipo_cuenta, f.monto]))
      } else if (id === 'libros') {
        descargarCsv('balance_general', ['Código', 'Cuenta', 'Tipo', 'Saldo BOB'],
          datos.general.map((f) => [f.cuenta_codigo, f.cuenta_nombre, f.tipo_cuenta, f.saldo]))
      } else {
        descargarCsv('resumen_resultados', ['Ingresos', 'Gastos', 'Resultado'],
          [[datos.resumen_resultados.ingresos, datos.resumen_resultados.gastos, datos.resumen_resultados.resultado]])
      }
      setDescargando(null)
    }, 400)
  }

  const opciones: Array<{ id: string; titulo: string; detalle: string; icono: IconName }> = [
    { id: 'plan-cuentas', titulo: 'Balance de comprobación', detalle: 'Debe, haber y saldos por cuenta', icono: 'bar-chart' },
    { id: 'libro-diario', titulo: 'Estado de resultados', detalle: 'Ingresos y gastos del periodo', icono: 'book' },
    { id: 'libros', titulo: 'Balance general', detalle: 'Activo, pasivo y patrimonio', icono: 'archive' },
    { id: 'estados', titulo: 'Resumen de resultados', detalle: 'Ingresos, gastos y resultado neto', icono: 'file-text' },
  ]

  return (
    <PanelBase module={module}>
      {cargando ? <EtiquetaCargando /> : error ? <EtiquetaError mensaje={error} /> : (
        <section className="grid gap-4 sm:grid-cols-2">
          {opciones.map((o) => (
            <article key={o.id} className={`${claseCard} flex items-center justify-between gap-4`}>
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-500 ring-1 ring-navy-100">
                  <Icon name={o.icono} className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-bold text-navy-900">{o.titulo}</p>
                  <p className="text-xs text-navy-500">{o.detalle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => descargar(o.id)}
                disabled={descargando !== null}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-pineapple-400 px-4 py-2 text-sm font-bold text-navy-950 transition-colors hover:bg-pineapple-500 disabled:opacity-60"
              >
                {descargando === o.id
                  ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-navy-950/40 border-t-transparent" aria-hidden="true" />
                  : <Icon name="download" className="h-4 w-4" />}
                CSV
              </button>
            </article>
          ))}
        </section>
      )}
      <p className="text-xs text-navy-400">Las descargas se generan en formato CSV (compatible con Excel) con los datos reales de la base.</p>
    </PanelBase>
  )
}

/* ------------------------------------------------------------------ */
/* GRÁFICOS ESTADÍSTICOS                                               */
/* ------------------------------------------------------------------ */
export function GraficosEstadisticosModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [datos, setDatos] = useState<EstadisticasRespuesta | null>(null)

  useEffect(() => {
    let vigente = true
    if (!token) return
    listarEstadisticas(token)
      .then((r) => { if (vigente) setDatos(r) })
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : undefined) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [token])

  if (cargando || error || !datos) {
    return (
      <PanelBase module={module}>
        {cargando ? <EtiquetaCargando /> : error ? <EtiquetaError mensaje={error} /> : null}
      </PanelBase>
    )
  }

  const serie = datos.serie.map((m) => ({
    mes: new Date(`${m.mes}T00:00:00`).toLocaleDateString('es-BO', { month: 'short' }),
    ingresos: Number(m.ingresos),
    gastos: Number(m.gastos),
  }))
  const max = Math.max(1, ...serie.map((m) => Math.max(m.ingresos, m.gastos)))
  const maxVolumen = Math.max(1, ...datos.mayores_saldos.map((c) => Number(c.volumen)))

  return (
    <PanelBase module={module}>
      <section className="grid gap-4 sm:grid-cols-3">
        <div className={claseCard}>
          <p className="text-xs font-bold uppercase tracking-widest text-navy-400">Ingresos</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-600">Bs {bs(datos.resumen.ingresos)}</p>
        </div>
        <div className={claseCard}>
          <p className="text-xs font-bold uppercase tracking-widest text-navy-400">Gastos</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-red-500">Bs {bs(datos.resumen.gastos)}</p>
        </div>
        <div className={claseCard}>
          <p className="text-xs font-bold uppercase tracking-widest text-navy-400">Resultado</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-navy-950">Bs {bs(datos.resumen.resultado)}</p>
        </div>
      </section>

      <section className={`${claseCard} p-6`}>
        <h2 className="text-sm font-bold text-navy-900">Ingresos vs gastos mensuales</h2>
        <div className="mt-5 flex h-52 items-end gap-2">
          {serie.map((m) => (
            <div key={m.mes} className="flex flex-1 flex-col items-center gap-1" title={`Ingresos Bs ${m.ingresos} · Gastos Bs ${m.gastos}`}>
              <div className="flex h-full w-full items-end justify-center gap-0.5">
                <div className="w-1/2 rounded-t bg-emerald-400" style={{ height: `${(m.ingresos / max) * 100}%` }} />
                <div className="w-1/2 rounded-t bg-red-300" style={{ height: `${(m.gastos / max) * 100}%` }} />
              </div>
              <span className="text-[10px] text-navy-400">{m.mes}</span>
            </div>
          ))}
          {serie.length === 0 && <p className="text-xs text-navy-400">Sin movimientos contabilizados todavía.</p>}
        </div>
        <div className="mt-3 flex items-center justify-center gap-5 text-xs text-navy-500">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-emerald-400" /> Ingresos</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-red-300" /> Gastos</span>
        </div>
      </section>

      <section className={`${claseCard} p-6`}>
        <h2 className="text-sm font-bold text-navy-900">Cuentas con mayor volumen de movimientos</h2>
        <div className="mt-4 space-y-3">
          {datos.mayores_saldos.map((cuenta) => (
            <div key={cuenta.cuenta_codigo}>
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-navy-700">{cuenta.cuenta_codigo} · {cuenta.cuenta_nombre}</span>
                <span className="tabular-nums text-navy-500">Bs {bs(cuenta.volumen)} · {cuenta.movimientos} mov.</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-navy-50">
                <div className="h-2 rounded-full bg-pineapple-400" style={{ width: `${(Number(cuenta.volumen) / maxVolumen) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={`${claseCard} p-6`}>
        <h2 className="text-sm font-bold text-navy-900">Saldos por tipo de cuenta</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {datos.saldos_por_tipo.map((s) => (
            <div key={s.tipo_cuenta} className="rounded-xl bg-navy-50/60 px-4 py-3 ring-1 ring-navy-100">
              <p className="text-[11px] font-bold uppercase tracking-widest text-navy-400">{s.tipo_cuenta}</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-navy-900">Bs {bs(s.saldo_total)}</p>
            </div>
          ))}
        </div>
      </section>
    </PanelBase>
  )
}

/* ------------------------------------------------------------------ */
/* Envolvente común de los paneles del contador                        */
/* ------------------------------------------------------------------ */
function PanelBase({ module, children }: { module: ModuleLink; children: React.ReactNode }) {
  return (
    <div className="space-y-6 animate-blurred-fade-in">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">{module.label}</h1>
        <p className="mt-1 max-w-2xl text-sm text-navy-500">{module.description}</p>
      </header>
      {children}
    </div>
  )
}
