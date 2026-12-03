import { useCallback, useEffect, useState } from 'react'
import Icon from '../ui/Icon'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import { ApiError } from '../../services/http'
import {
  descargarReporteGlobalPdf,
  obtenerReporteGlobal,
  type ReporteGlobal,
  type SeccionReporte,
} from '../../services/reporteGlobalApi'

const SECCIONES: Array<{ id: SeccionReporte; label: string }> = [
  { id: 'cuentas_por_pagar', label: 'Cuentas por pagar' },
  { id: 'cuentas_por_cobrar', label: 'Cuentas por cobrar' },
  { id: 'ventas', label: 'Ventas' },
  { id: 'compras', label: 'Compras' },
  { id: 'caja', label: 'Cajas y bancos' },
  { id: 'contabilidad', label: 'Contabilidad' },
]

const TODAS = SECCIONES.map((s) => s.id)

const bs = (n: number) =>
  `Bs ${n.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const usd = (n: number) =>
  `$ ${n.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const card = 'rounded-2xl bg-white p-4 shadow-sm ring-1 ring-navy-100'
const tabla = 'w-full min-w-[640px] text-left text-xs'

function Kpi({ titulo, valor, acento }: { titulo: string; valor: string; acento: string }) {
  return (
    <article className="rounded-xl bg-white px-4 py-3 shadow-sm ring-1 ring-navy-100">
      <p className="text-[10px] font-bold uppercase tracking-widest text-navy-400">{titulo}</p>
      <p className={`mt-1 text-lg font-bold tabular-nums ${acento}`}>{valor}</p>
    </article>
  )
}

function SinDatos({ texto }: { texto: string }) {
  return <p className="py-6 text-center text-xs text-navy-400">{texto}</p>
}

/** Panel REAL del módulo `reporte_global`: reporte operativo unificado. */
export default function ReporteGlobalModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()

  const [seleccion, setSeleccion] = useState<SeccionReporte[]>(TODAS)
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [datos, setDatos] = useState<ReporteGlobal | null>(null)
  const [cargando, setCargando] = useState(true)
  const [descargando, setDescargando] = useState(false)
  const [error, setError] = useState<string | undefined>()

  const consultar = useCallback(async () => {
    if (!token) return
    if (seleccion.length === 0) {
      setError('Selecciona al menos una sección para generar el reporte.')
      return
    }
    setCargando(true)
    setError(undefined)
    try {
      setDatos(await obtenerReporteGlobal(token, { secciones: seleccion, desde: desde || undefined, hasta: hasta || undefined }))
    } catch (excepcion) {
      setError(excepcion instanceof Error ? excepcion.message : 'No se pudo generar el reporte.')
    } finally {
      setCargando(false)
    }
  }, [token, seleccion, desde, hasta])

  useEffect(() => {
    void consultar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  const alternar = (id: SeccionReporte) => {
    setSeleccion((actual) =>
      actual.includes(id) ? actual.filter((s) => s !== id) : [...actual, id],
    )
  }

  const descargarPdf = async () => {
    if (!token) return
    if (seleccion.length === 0) {
      setError('Selecciona al menos una sección para descargar el PDF.')
      return
    }
    setDescargando(true)
    setError(undefined)
    try {
      await descargarReporteGlobalPdf(token, { secciones: seleccion, desde: desde || undefined, hasta: hasta || undefined })
    } catch (excepcion) {
      setError(excepcion instanceof ApiError ? excepcion.message : 'No se pudo descargar el PDF.')
    } finally {
      setDescargando(false)
    }
  }

  const secciones = datos?.secciones

  return (
    <div className="space-y-6 animate-blurred-fade-in">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">{module.label}</h1>
        <p className="mt-1 max-w-2xl text-sm text-navy-500">{module.description}</p>
      </header>

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-navy-100">
        <div className="flex flex-wrap items-end gap-4">
          <div className="grow">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-navy-400">Secciones</p>
            <div className="flex flex-wrap gap-2">
              {SECCIONES.map((s) => {
                const activa = seleccion.includes(s.id)
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => alternar(s.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition-colors ${
                      activa
                        ? 'bg-navy-900 text-white ring-navy-900'
                        : 'bg-white text-navy-500 ring-navy-200 hover:bg-navy-50'
                    }`}
                  >
                    {activa && <Icon name="check-circle" className="h-3 w-3" />}
                    {s.label}
                  </button>
                )
              })}
            </div>
          </div>

          <label className="text-xs font-semibold text-navy-500">
            Desde
            <input
              type="date"
              value={desde}
              onChange={(e) => setDesde(e.target.value)}
              className="mt-1 block rounded-xl border border-navy-200 px-3 py-2 text-sm text-navy-800 outline-none focus:border-navy-400"
            />
          </label>
          <label className="text-xs font-semibold text-navy-500">
            Hasta
            <input
              type="date"
              value={hasta}
              onChange={(e) => setHasta(e.target.value)}
              className="mt-1 block rounded-xl border border-navy-200 px-3 py-2 text-sm text-navy-800 outline-none focus:border-navy-400"
            />
          </label>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void consultar()}
              disabled={cargando}
              className="inline-flex items-center gap-1.5 rounded-full bg-navy-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy-800 disabled:opacity-60"
            >
              <Icon name="search" className="h-3.5 w-3.5" />
              Actualizar
            </button>
            <button
              type="button"
              onClick={() => void descargarPdf()}
              disabled={descargando}
              className="inline-flex items-center gap-1.5 rounded-full bg-pineapple-400 px-4 py-2 text-xs font-bold text-navy-950 transition-colors hover:bg-pineapple-500 disabled:opacity-60"
            >
              <Icon name="download" className="h-3.5 w-3.5" />
              {descargando ? 'Generando…' : 'PDF'}
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
          <Icon name="alert-triangle" className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {cargando ? (
        <div className="flex items-center justify-center gap-3 py-20 text-sm font-medium text-navy-400">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
          Generando reporte…
        </div>
      ) : secciones && (
        <>
          {secciones.cuentas_por_pagar && (
            <section className={card}>
              <h2 className="text-sm font-bold text-navy-900">Cuentas por pagar</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
                <Kpi titulo="Documentos" valor={String(secciones.cuentas_por_pagar.resumen.documentos)} acento="text-navy-900" />
                <Kpi titulo="Total" valor={bs(secciones.cuentas_por_pagar.resumen.total_bob)} acento="text-navy-900" />
                <Kpi titulo="Pagado" valor={bs(secciones.cuentas_por_pagar.resumen.pagado_bob)} acento="text-emerald-600" />
                <Kpi titulo="Saldo" valor={bs(secciones.cuentas_por_pagar.resumen.saldo_bob)} acento="text-red-600" />
                <Kpi titulo="Pendientes" valor={String(secciones.cuentas_por_pagar.resumen.pendientes)} acento="text-pineapple-600" />
              </div>
              <div className="mt-3 overflow-x-auto">
                <table className={tabla}>
                  <thead className="text-[10px] uppercase tracking-wider text-navy-400">
                    <tr><th className="py-2">Fecha</th><th>Documento</th><th>Proveedor</th><th>Estado</th><th className="text-right">Total</th><th className="text-right">Pagado</th><th className="text-right">Saldo</th></tr>
                  </thead>
                  <tbody className="divide-y divide-navy-50">
                    {secciones.cuentas_por_pagar.filas.length === 0 ? (
                      <tr><td colSpan={7}><SinDatos texto="Sin cuentas por pagar en el periodo." /></td></tr>
                    ) : secciones.cuentas_por_pagar.filas.map((f) => (
                      <tr key={f.id} className="text-navy-700">
                        <td className="py-1.5">{f.fecha}</td>
                        <td>{f.numero_documento ?? '—'}</td>
                        <td className="font-medium text-navy-900">{f.proveedor}</td>
                        <td>{f.estado}</td>
                        <td className="text-right tabular-nums">{f.moneda} {f.total.toLocaleString('es-BO')}</td>
                        <td className="text-right tabular-nums">{f.pagado.toLocaleString('es-BO')}</td>
                        <td className="text-right font-semibold tabular-nums">{f.saldo.toLocaleString('es-BO')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {secciones.cuentas_por_cobrar && (
            <section className={card}>
              <h2 className="text-sm font-bold text-navy-900">Cuentas por cobrar</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
                <Kpi titulo="Documentos" valor={String(secciones.cuentas_por_cobrar.resumen.documentos)} acento="text-navy-900" />
                <Kpi titulo="Cartera BOB" valor={bs(secciones.cuentas_por_cobrar.resumen.cartera_bob)} acento="text-navy-900" />
                <Kpi titulo="Cartera USD" valor={usd(secciones.cuentas_por_cobrar.resumen.cartera_usd)} acento="text-navy-900" />
                <Kpi titulo="Cobrado BOB" valor={bs(secciones.cuentas_por_cobrar.resumen.cobrado_bob)} acento="text-emerald-600" />
                <Kpi titulo="Vencidos" valor={String(secciones.cuentas_por_cobrar.resumen.vencidos)} acento="text-red-600" />
              </div>
              <div className="mt-3 overflow-x-auto">
                <table className={tabla}>
                  <thead className="text-[10px] uppercase tracking-wider text-navy-400">
                    <tr><th className="py-2">Fecha</th><th>Documento</th><th>Cliente</th><th>Estado</th><th className="text-right">Total</th><th className="text-right">Cobrado</th><th className="text-right">Saldo</th></tr>
                  </thead>
                  <tbody className="divide-y divide-navy-50">
                    {secciones.cuentas_por_cobrar.filas.length === 0 ? (
                      <tr><td colSpan={7}><SinDatos texto="Sin cuentas por cobrar en el periodo." /></td></tr>
                    ) : secciones.cuentas_por_cobrar.filas.map((f) => (
                      <tr key={f.id} className="text-navy-700">
                        <td className="py-1.5">{f.fecha}</td>
                        <td>{f.numero_documento ?? '—'}</td>
                        <td className="font-medium text-navy-900">{f.cliente}</td>
                        <td>{f.estado}{f.vencido ? ' · VENCIDO' : ''}</td>
                        <td className="text-right tabular-nums">{f.moneda} {f.total.toLocaleString('es-BO')}</td>
                        <td className="text-right tabular-nums">{f.cobrado.toLocaleString('es-BO')}</td>
                        <td className="text-right font-semibold tabular-nums">{f.saldo.toLocaleString('es-BO')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {secciones.ventas && (
            <section className={card}>
              <h2 className="text-sm font-bold text-navy-900">Ventas</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <Kpi titulo="Documentos" valor={String(secciones.ventas.resumen.documentos)} acento="text-navy-900" />
                <Kpi titulo="Total BOB" valor={bs(secciones.ventas.resumen.total_bob)} acento="text-emerald-600" />
                <Kpi titulo="Total USD" valor={usd(secciones.ventas.resumen.total_usd)} acento="text-emerald-600" />
              </div>
              <div className="mt-3 overflow-x-auto">
                <table className={tabla}>
                  <thead className="text-[10px] uppercase tracking-wider text-navy-400">
                    <tr><th className="py-2">Mes</th><th className="text-right">Documentos</th><th className="text-right">Total BOB</th><th className="text-right">Total USD</th></tr>
                  </thead>
                  <tbody className="divide-y divide-navy-50">
                    {secciones.ventas.por_mes.length === 0 ? (
                      <tr><td colSpan={4}><SinDatos texto="Sin ventas en el periodo." /></td></tr>
                    ) : secciones.ventas.por_mes.map((f) => (
                      <tr key={f.mes} className="text-navy-700">
                        <td className="py-1.5 font-medium text-navy-900">{f.mes}</td>
                        <td className="text-right tabular-nums">{f.documentos}</td>
                        <td className="text-right tabular-nums">{f.total_bob.toLocaleString('es-BO')}</td>
                        <td className="text-right tabular-nums">{f.total_usd.toLocaleString('es-BO')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {secciones.compras && (
            <section className={card}>
              <h2 className="text-sm font-bold text-navy-900">Compras</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
                <Kpi titulo="Compras" valor={String(secciones.compras.resumen.compras)} acento="text-navy-900" />
                <Kpi titulo="Total BOB" valor={bs(secciones.compras.resumen.total_bob)} acento="text-navy-900" />
                <Kpi titulo="Total USD" valor={usd(secciones.compras.resumen.total_usd)} acento="text-navy-900" />
                <Kpi titulo="Pendientes" valor={String(secciones.compras.resumen.pendientes)} acento="text-pineapple-600" />
                <Kpi titulo="Pagadas" valor={String(secciones.compras.resumen.pagadas)} acento="text-emerald-600" />
              </div>
              <div className="mt-3 overflow-x-auto">
                <table className={tabla}>
                  <thead className="text-[10px] uppercase tracking-wider text-navy-400">
                    <tr><th className="py-2">Fecha</th><th>Documento</th><th>Proveedor</th><th>Estado</th><th className="text-right">BOB</th><th className="text-right">USD</th></tr>
                  </thead>
                  <tbody className="divide-y divide-navy-50">
                    {secciones.compras.filas.length === 0 ? (
                      <tr><td colSpan={6}><SinDatos texto="Sin compras en el periodo." /></td></tr>
                    ) : secciones.compras.filas.map((f) => (
                      <tr key={f.id} className="text-navy-700">
                        <td className="py-1.5">{f.fecha}</td>
                        <td>{f.numero_documento ?? '—'}</td>
                        <td className="font-medium text-navy-900">{f.proveedor}</td>
                        <td>{f.estado}</td>
                        <td className="text-right tabular-nums">{f.monto_bob === null ? '—' : f.monto_bob.toLocaleString('es-BO')}</td>
                        <td className="text-right tabular-nums">{f.monto_usd === null ? '—' : f.monto_usd.toLocaleString('es-BO')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {secciones.caja && (
            <section className={card}>
              <h2 className="text-sm font-bold text-navy-900">Cajas y bancos</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                <Kpi titulo="Movimientos" valor={String(secciones.caja.resumen.movimientos)} acento="text-navy-900" />
                <Kpi titulo="Ingresos" valor={bs(secciones.caja.resumen.ingresos_bob)} acento="text-emerald-600" />
                <Kpi titulo="Egresos" valor={bs(secciones.caja.resumen.egresos_bob)} acento="text-red-600" />
                <Kpi titulo="Saldo" valor={bs(secciones.caja.resumen.saldo_bob)} acento="text-navy-900" />
              </div>
              {secciones.caja.por_caja.length > 0 && (
                <div className="mt-3 overflow-x-auto">
                  <table className={tabla}>
                    <thead className="text-[10px] uppercase tracking-wider text-navy-400">
                      <tr><th className="py-2">Caja / banco</th><th className="text-right">Ingresos</th><th className="text-right">Egresos</th><th className="text-right">Saldo</th></tr>
                    </thead>
                    <tbody className="divide-y divide-navy-50">
                      {secciones.caja.por_caja.map((f) => (
                        <tr key={f.caja} className="text-navy-700">
                          <td className="py-1.5 font-medium text-navy-900">{f.caja}</td>
                          <td className="text-right tabular-nums">{f.ingresos.toLocaleString('es-BO')}</td>
                          <td className="text-right tabular-nums">{f.egresos.toLocaleString('es-BO')}</td>
                          <td className="text-right font-semibold tabular-nums">{f.saldo.toLocaleString('es-BO')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {secciones.contabilidad && (
            <section className={card}>
              <h2 className="text-sm font-bold text-navy-900">Contabilidad</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-3 xl:grid-cols-6">
                <Kpi titulo="Activo" valor={bs(secciones.contabilidad.resumen.activo)} acento="text-navy-900" />
                <Kpi titulo="Pasivo" valor={bs(secciones.contabilidad.resumen.pasivo)} acento="text-navy-900" />
                <Kpi titulo="Patrimonio" valor={bs(secciones.contabilidad.resumen.patrimonio)} acento="text-navy-900" />
                <Kpi titulo="Ingresos" valor={bs(secciones.contabilidad.resumen.ingresos)} acento="text-emerald-600" />
                <Kpi titulo="Gastos" valor={bs(secciones.contabilidad.resumen.gastos)} acento="text-red-600" />
                <Kpi titulo="Resultado" valor={bs(secciones.contabilidad.resumen.resultado)} acento="text-navy-900" />
              </div>
              <div className="mt-3 overflow-x-auto">
                <table className={tabla}>
                  <thead className="text-[10px] uppercase tracking-wider text-navy-400">
                    <tr><th className="py-2">Código</th><th>Cuenta</th><th className="text-right">Debe</th><th className="text-right">Haber</th><th className="text-right">Saldo deudor</th><th className="text-right">Saldo acreedor</th></tr>
                  </thead>
                  <tbody className="divide-y divide-navy-50">
                    {secciones.contabilidad.comprobacion.length === 0 ? (
                      <tr><td colSpan={6}><SinDatos texto="Sin datos contables." /></td></tr>
                    ) : secciones.contabilidad.comprobacion.map((f) => (
                      <tr key={f.cuenta_codigo} className="text-navy-700">
                        <td className="py-1.5 font-mono text-[11px] font-semibold text-navy-600">{f.cuenta_codigo}</td>
                        <td className="font-medium text-navy-900">{f.cuenta_nombre}</td>
                        <td className="text-right tabular-nums">{f.total_debe.toLocaleString('es-BO')}</td>
                        <td className="text-right tabular-nums">{f.total_haber.toLocaleString('es-BO')}</td>
                        <td className="text-right tabular-nums">{f.saldo_deudor.toLocaleString('es-BO')}</td>
                        <td className="text-right tabular-nums">{f.saldo_acreedor.toLocaleString('es-BO')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
