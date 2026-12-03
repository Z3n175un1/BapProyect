import { Fragment, useCallback, useEffect, useState, type FormEvent } from 'react'
import Icon, { type IconName } from '../ui/Icon'
import FormDrawer from '../ui/FormDrawer'
import ConfirmDialog from '../ui/ConfirmDialog'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import {
  catalogosCxc,
  crearDocumento,
  editarDocumento,
  eliminarDocumento,
  listarCxc,
  registrarMovimiento,
  type CatalogoCxc,
  type DocumentoCxc,
} from '../../services/cxcApi'

const ESTADO: Record<string, { label: string; clase: string; icono: IconName }> = {
  PENDIENTE: { label: 'Pendiente', clase: 'bg-pineapple-50 text-pineapple-700 ring-1 ring-pineapple-200', icono: 'clock' },
  PARCIAL: { label: 'Parcial', clase: 'bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200', icono: 'trending-down' },
  SALDADO: { label: 'Saldado', clase: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200', icono: 'check-circle' },
}

const TIPOS_MOVIMIENTO: Record<number, string> = {
  1: 'Cargo (SUMA/DEBE)',
  2: 'Cobro (RESTA/HABER)',
  3: 'Ajuste USD',
  4: 'Ajuste BOB',
}

const claseInput =
  'w-full rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-300 focus:border-pineapple-400 focus:outline-none focus:ring-2 focus:ring-pineapple-200'

function formatMonto(valor: number | null, moneda: string): string {
  if (valor === null) return '—'
  return `${moneda} ${valor.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/** Panel REAL del módulo gestion_cobros: cartera de documentos de venta
 *  (FA/ND) con saldos, cobros y ajustes por documento. */
export default function CxcModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()

  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [aviso, setAviso] = useState<string | undefined>()
  const [catalogos, setCatalogos] = useState<CatalogoCxc | null>(null)
  const [documentos, setDocumentos] = useState<DocumentoCxc[]>([])
  const [resumen, setResumen] = useState({ documentos: 0, saldados: 0, vencidos: 0, cartera_bob: 0, cartera_usd: 0, saldo_vencido_bob: 0, saldo_vencido_usd: 0, cobrado_bob: 0, cobrado_usd: 0 })
  const [busqueda, setBusqueda] = useState('')
  const [expandido, setExpandido] = useState<number | null>(null)

  const [formDoc, setFormDoc] = useState<{
    abierto: boolean
    id: number | null
    cliente_id: string
    codigo_movimiento: string
    fecha_movimiento: string
    fecha_vencimiento: string
    numero_documento: string
    moneda_documento: string
    monto_bob: string
    monto_usd: string
  } | null>(null)
  const [guardandoDoc, setGuardandoDoc] = useState(false)

  const [modalMov, setModalMov] = useState<DocumentoCxc | null>(null)
  const [formMov, setFormMov] = useState({ tipo_movimiento: '2', monto_bob: '', monto_usd: '', fecha_movimiento: '', numero_documento_pago: '' })
  const [guardandoMov, setGuardandoMov] = useState(false)

  const [modalBaja, setModalBaja] = useState<DocumentoCxc | null>(null)
  const [eliminando, setEliminando] = useState(false)

  const listar = useCallback(async (aguja: string) => {
    if (!token) return
    setCargando(true)
    setError(undefined)
    try {
      const datos = await listarCxc(token, aguja)
      setDocumentos(datos.documentos)
      setResumen(datos.resumen)
    } catch (excepcion) {
      setError(excepcion instanceof Error ? excepcion.message : 'No se pudo listar la cartera.')
    } finally {
      setCargando(false)
    }
  }, [token])

  useEffect(() => {
    void listar('')
    if (!token) return
    catalogosCxc(token)
      .then(setCatalogos)
      .catch(() => setError('No se pudieron cargar los catálogos.'))
  }, [listar, token])

  const buscar = (e: FormEvent) => {
    e.preventDefault()
    void listar(busqueda)
  }

  const abrirNuevo = () => {
    setAviso(undefined)
    setFormDoc({
      abierto: true,
      id: null,
      cliente_id: '',
      codigo_movimiento: '1',
      fecha_movimiento: new Date().toISOString().slice(0, 10),
      fecha_vencimiento: '',
      numero_documento: '',
      moneda_documento: '1',
      monto_bob: '',
      monto_usd: '',
    })
  }

  const abrirEditar = (doc: DocumentoCxc) => {
    setAviso(undefined)
    setFormDoc({
      abierto: true,
      id: doc.id,
      cliente_id: String(doc.cliente_id),
      codigo_movimiento: String(doc.codigo_movimiento),
      fecha_movimiento: doc.fecha_movimiento,
      fecha_vencimiento: doc.fecha_vencimiento ?? '',
      numero_documento: doc.numero_documento ?? '',
      moneda_documento: String(doc.moneda_documento),
      monto_bob: doc.monto_bob === null ? '' : String(doc.monto_bob),
      monto_usd: doc.monto_usd === null ? '' : String(doc.monto_usd),
    })
  }

  const guardarDoc = async (e: FormEvent) => {
    e.preventDefault()
    if (!token || !formDoc) return
    setGuardandoDoc(true)
    setError(undefined)
    try {
      const datos = {
        cliente_id: Number(formDoc.cliente_id),
        codigo_movimiento: Number(formDoc.codigo_movimiento),
        fecha_movimiento: formDoc.fecha_movimiento,
        fecha_vencimiento: formDoc.fecha_vencimiento.trim() === '' ? null : formDoc.fecha_vencimiento,
        numero_documento: formDoc.numero_documento.trim() || null,
        moneda_documento: Number(formDoc.moneda_documento),
        monto_bob: formDoc.monto_bob.trim() === '' ? null : Number(formDoc.monto_bob),
        monto_usd: formDoc.monto_usd.trim() === '' ? null : Number(formDoc.monto_usd),
      }
      setAviso(
        formDoc.id === null
          ? (await crearDocumento(token, datos)).message
          : (await editarDocumento(token, formDoc.id, datos)).message,
      )
      setFormDoc(null)
      await listar(busqueda)
    } catch (excepcion) {
      setError(excepcion instanceof Error ? excepcion.message : 'No se pudo guardar el documento.')
    } finally {
      setGuardandoDoc(false)
    }
  }

  const abrirMovimiento = (doc: DocumentoCxc) => {
    setAviso(undefined)
    setModalMov(doc)
    setFormMov({
      tipo_movimiento: '2',
      monto_bob: '',
      monto_usd: '',
      fecha_movimiento: new Date().toISOString().slice(0, 10),
      numero_documento_pago: '',
    })
  }

  const guardarMovimiento = async (e: FormEvent) => {
    e.preventDefault()
    if (!token || !modalMov) return
    setGuardandoMov(true)
    setError(undefined)
    try {
      const tipo = Number(formMov.tipo_movimiento)
      setAviso(
        (
          await registrarMovimiento(token, modalMov.id, {
            tipo_movimiento: tipo,
            monto_bob: tipo === 3 || formMov.monto_bob.trim() === '' ? null : Number(formMov.monto_bob),
            monto_usd: tipo !== 3 && tipo !== 2 ? null : formMov.monto_usd.trim() === '' ? null : Number(formMov.monto_usd),
            fecha_movimiento: formMov.fecha_movimiento,
            numero_documento_pago: formMov.numero_documento_pago.trim() || null,
          })
        ).message,
      )
      setModalMov(null)
      await listar(busqueda)
    } catch (excepcion) {
      setError(excepcion instanceof Error ? excepcion.message : 'No se pudo registrar el movimiento.')
    } finally {
      setGuardandoMov(false)
    }
  }

  const confirmarBaja = async () => {
    if (!token || !modalBaja) return
    setEliminando(true)
    setError(undefined)
    try {
      setAviso(await eliminarDocumento(token, modalBaja.id))
      setModalBaja(null)
      await listar(busqueda)
    } catch (excepcion) {
      setError(excepcion instanceof Error ? excepcion.message : 'No se pudo eliminar el documento.')
    } finally {
      setEliminando(false)
    }
  }

  const kpis = [
    { etiqueta: 'Documentos', valor: resumen.documentos.toLocaleString('es-BO'), detalle: `${resumen.saldados} saldados` },
    { etiqueta: 'Vencidos', valor: resumen.vencidos.toLocaleString('es-BO'), detalle: `saldo vencido ${formatMonto(resumen.saldo_vencido_bob, 'BOB')}` },
    { etiqueta: 'Cartera BOB', valor: formatMonto(resumen.cartera_bob, 'BOB'), detalle: `cobrado ${formatMonto(resumen.cobrado_bob, 'BOB')}` },
    { etiqueta: 'Cartera USD', valor: formatMonto(resumen.cartera_usd, 'USD'), detalle: `cobrado ${formatMonto(resumen.cobrado_usd, 'USD')}` },
  ]

  return (
    <div className="space-y-6 animate-blurred-fade-in">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">{module.label}</h1>
          <p className="mt-1 max-w-2xl text-sm text-navy-500">{module.description}</p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-navy-700 ring-1 ring-navy-100">
          <Icon name="wallet" className="h-3.5 w-3.5 text-navy-400" />
          Cartera de documentos de venta (test.documento_venta)
        </span>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.etiqueta} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-navy-100">
            <p className="text-xs font-semibold uppercase tracking-widest text-navy-400">{kpi.etiqueta}</p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-navy-950">{kpi.valor}</p>
            <p className="mt-1 text-xs text-navy-500">{kpi.detalle}</p>
          </div>
        ))}
      </section>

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

      <section className="rounded-2xl bg-white shadow-sm ring-1 ring-navy-100">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-100 px-5 py-4">
          <h2 className="text-xs font-bold uppercase tracking-widest text-navy-500">
            Documentos ({documentos.length})
          </h2>
          <div className="flex items-center gap-2">
            <form onSubmit={buscar} className="flex items-center gap-2">
              <div className="relative">
                <Icon name="search" className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-300" />
                <input
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Cliente o número de documento"
                  className="w-64 rounded-lg border border-navy-200 py-1.5 pl-8 pr-3 text-sm text-navy-900 placeholder:text-navy-300 focus:border-pineapple-400 focus:outline-none focus:ring-2 focus:ring-pineapple-200"
                />
              </div>
            </form>
            <button
              type="button"
              onClick={abrirNuevo}
              className="inline-flex items-center gap-2 rounded-full bg-pineapple-400 px-4 py-1.5 text-xs font-bold text-navy-950 shadow-sm transition-colors hover:bg-pineapple-500"
            >
              <Icon name="plus" className="h-3.5 w-3.5" />
              Nuevo documento
            </button>
          </div>
        </header>

        <div className="p-2">
          {cargando ? (
            <div className="flex items-center justify-center gap-3 py-14 text-sm font-medium text-navy-400">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
              Cargando cartera…
            </div>
          ) : documentos.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-14 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-50 text-navy-300 ring-1 ring-navy-100">
                <Icon name="receipt" className="h-6 w-6" />
              </span>
              <p className="text-sm font-semibold text-navy-800">No hay documentos de venta registrados</p>
              <p className="max-w-sm text-xs text-navy-500">
                Registra la primera factura o nota de débito con el botón «Nuevo documento».
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-navy-50 bg-navy-50/50 text-[11px] uppercase tracking-wider text-navy-400">
                    <th className="px-4 py-2.5 text-left font-semibold">Documento</th>
                    <th className="px-4 py-2.5 text-left font-semibold">Cliente</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Monto</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Cobrado</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Saldo</th>
                    <th className="px-4 py-2.5 text-center font-semibold">Estado</th>
                    <th className="px-4 py-2.5 text-center font-semibold">Vence</th>
                    <th className="px-4 py-2.5 text-center font-semibold">Días</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {documentos.map((doc) => {
                    const estado = ESTADO[doc.estado] ?? ESTADO.PENDIENTE
                    const montoBase = doc.moneda_documento === 2 ? doc.monto_usd : doc.monto_bob
                    return (
                      <Fragment key={doc.id}>
                        <tr className="border-b border-navy-50 transition-colors last:border-0 hover:bg-pineapple-50/40">
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-bold text-navy-600 ring-1 ring-navy-100">
                              {doc.codigo}
                            </span>
                            <p className="mt-1 font-semibold text-navy-900">{doc.numero_documento ?? `#${doc.id}`}</p>
                            <p className="text-xs text-navy-400">{doc.fecha_movimiento}</p>
                          </td>
                          <td className="px-4 py-3 font-medium text-navy-900">{doc.razon_social}</td>
                          <td className="px-4 py-3 text-right tabular-nums text-navy-900">{formatMonto(montoBase, doc.moneda)}</td>
                          <td className="px-4 py-3 text-right tabular-nums text-emerald-700">{formatMonto(doc.cobrado, doc.moneda)}</td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums text-navy-950">{formatMonto(doc.saldo, doc.moneda)}</td>
                          <td className="px-4 py-3 text-center">
                            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${estado.clase}`}>
                              <Icon name={estado.icono} className="h-3 w-3" />
                              {estado.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            {doc.fecha_vencimiento ? (
                              doc.vencido ? (
                                <span className="inline-flex flex-col items-center rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600 ring-1 ring-red-200">
                                  <span className="inline-flex items-center gap-1">
                                    <Icon name="alert-triangle" className="h-3 w-3" />
                                    Vencido
                                  </span>
                                  <span className="tabular-nums">{doc.dias_vencido} d · {doc.fecha_vencimiento}</span>
                                </span>
                              ) : (
                                <span className="tabular-nums text-navy-600">{doc.fecha_vencimiento}</span>
                              )
                            ) : (
                              <span className="text-navy-300">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center tabular-nums text-navy-600">{doc.dias_antiguedad}</td>
                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setExpandido(expandido === doc.id ? null : doc.id)}
                                title="Ver movimientos"
                                aria-label={`Movimientos de ${doc.numero_documento ?? doc.id}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-navy-400 transition-colors hover:bg-navy-100 hover:text-navy-800"
                              >
                                <Icon name={expandido === doc.id ? 'chevron-down' : 'clipboard'} className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => abrirMovimiento(doc)}
                                disabled={doc.estado === 'SALDADO'}
                                title={doc.estado === 'SALDADO' ? 'Documento saldado' : 'Registrar cobro / ajuste'}
                                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-40"
                              >
                                <Icon name="wallet" className="h-3.5 w-3.5" />
                                Cobrar
                              </button>
                              <button
                                type="button"
                                onClick={() => abrirEditar(doc)}
                                title="Editar documento"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-navy-400 transition-colors hover:bg-navy-100 hover:text-navy-800"
                              >
                                <Icon name="edit" className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setAviso(undefined)
                                  setModalBaja(doc)
                                }}
                                title="Eliminar documento"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-navy-400 transition-colors hover:bg-red-50 hover:text-red-600"
                              >
                                <Icon name="trash-2" className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                        {expandido === doc.id && (
                          <tr className="bg-navy-50/60">
                            <td colSpan={9} className="px-4 py-3">
                              {doc.transacciones.length === 0 ? (
                                <p className="py-2 text-center text-xs text-navy-400">Sin movimientos registrados.</p>
                              ) : (
                                <ul className="divide-y divide-navy-100 rounded-xl bg-white ring-1 ring-navy-100">
                                  {doc.transacciones.map((mov) => (
                                    <li key={mov.id} className="flex flex-wrap items-center gap-x-3 px-4 py-2 text-xs">
                                      <span className="font-semibold text-navy-700">{TIPOS_MOVIMIENTO[mov.tipo_movimiento] ?? `Tipo ${mov.tipo_movimiento}`}</span>
                                      <span className="tabular-nums text-navy-900">
                                        {formatMonto(doc.moneda_documento === 2 ? mov.monto_usd : mov.monto_bob, doc.moneda)}
                                      </span>
                                      <span className="text-navy-400">{mov.fecha_movimiento}</span>
                                      {mov.numero_documento_pago && <span className="text-navy-500">Recibo: {mov.numero_documento_pago}</span>}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* --- Panel lateral: documento de venta --- */}
      {formDoc && (
        <FormDrawer
          titulo={formDoc.id === null ? 'Nuevo documento de venta' : `Editar documento #${formDoc.id}`}
          subtitulo="Factura (FA) o nota de débito (ND) de la cartera."
          textoEnviar={formDoc.id === null ? 'Registrar documento' : 'Guardar cambios'}
          enviando={guardandoDoc}
          onClose={() => setFormDoc(null)}
          onSubmit={guardarDoc}
          ancho="md"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Cliente *</span>
              <select required value={formDoc.cliente_id} onChange={(e) => setFormDoc({ ...formDoc, cliente_id: e.target.value })} className={`mt-1.5 ${claseInput}`}>
                <option value="">Selecciona un cliente…</option>
                {catalogos?.clientes.map((c) => (
                  <option key={c.id} value={c.id}>{c.razon_social} ({c.tipo_documento} {c.numero_documento ?? '—'})</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Código *</span>
              <select required value={formDoc.codigo_movimiento} onChange={(e) => setFormDoc({ ...formDoc, codigo_movimiento: e.target.value })} className={`mt-1.5 ${claseInput}`}>
                {catalogos?.codigos_movimiento.map((cm) => (
                  <option key={cm.id} value={cm.id}>{cm.codigo} · {cm.descripcion}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Fecha *</span>
              <input required type="date" value={formDoc.fecha_movimiento} onChange={(e) => setFormDoc({ ...formDoc, fecha_movimiento: e.target.value })} className={`mt-1.5 ${claseInput}`} />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Vencimiento</span>
              <input type="date" value={formDoc.fecha_vencimiento} onChange={(e) => setFormDoc({ ...formDoc, fecha_vencimiento: e.target.value })} className={`mt-1.5 ${claseInput}`} />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Número de documento</span>
              <input value={formDoc.numero_documento} maxLength={20} placeholder="F-0001" onChange={(e) => setFormDoc({ ...formDoc, numero_documento: e.target.value })} className={`mt-1.5 ${claseInput}`} />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Moneda *</span>
              <select required value={formDoc.moneda_documento} onChange={(e) => setFormDoc({ ...formDoc, moneda_documento: e.target.value })} className={`mt-1.5 ${claseInput}`}>
                {catalogos?.monedas.map((m) => (
                  <option key={m.id} value={m.id}>{m.descripcion}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Monto BOB</span>
              <input type="number" step="0.01" min="0" value={formDoc.monto_bob} placeholder="0.00" onChange={(e) => setFormDoc({ ...formDoc, monto_bob: e.target.value })} className={`mt-1.5 ${claseInput}`} />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Monto USD</span>
              <input type="number" step="0.01" min="0" value={formDoc.monto_usd} placeholder="0.00" onChange={(e) => setFormDoc({ ...formDoc, monto_usd: e.target.value })} className={`mt-1.5 ${claseInput}`} />
            </label>
            <p className="sm:col-span-2 rounded-xl bg-pineapple-50 px-3 py-2 text-xs text-navy-700 ring-1 ring-pineapple-200">
              Indica al menos un monto (BOB o USD). El saldo se calcula en la moneda del documento.
            </p>
          </div>
        </FormDrawer>
      )}

      {/* --- Panel lateral: registrar cobro / ajuste --- */}
      {modalMov && (
        <FormDrawer
          titulo="Registrar movimiento"
          subtitulo={`${modalMov.numero_documento ?? `#${modalMov.id}`} · ${modalMov.razon_social} · saldo ${formatMonto(modalMov.saldo, modalMov.moneda)}`}
          textoEnviar="Registrar movimiento"
          enviando={guardandoMov}
          onClose={() => setModalMov(null)}
          onSubmit={guardarMovimiento}
          ancho="sm"
        >
          <div className="grid gap-4">
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Tipo de movimiento *</span>
              <select required value={formMov.tipo_movimiento} onChange={(e) => setFormMov({ ...formMov, tipo_movimiento: e.target.value })} className={`mt-1.5 ${claseInput}`}>
                <option value="2">Cobro (RESTA / HABER)</option>
                <option value="1">Cargo adicional (SUMA / DEBE)</option>
                <option value="4">Ajuste BOB (+/−)</option>
                <option value="3">Ajuste USD (+/−)</option>
              </select>
            </label>
            {formMov.tipo_movimiento !== '3' && (
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">
                  Monto BOB * {formMov.tipo_movimiento === '4' && '(positivo o negativo)'}
                </span>
                <input required type="number" step="0.01" value={formMov.monto_bob} onChange={(e) => setFormMov({ ...formMov, monto_bob: e.target.value })} className={`mt-1.5 ${claseInput}`} />
              </label>
            )}
            {formMov.tipo_movimiento === '3' && (
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Monto USD (positivo o negativo) *</span>
                <input required type="number" step="0.01" value={formMov.monto_usd} onChange={(e) => setFormMov({ ...formMov, monto_usd: e.target.value })} className={`mt-1.5 ${claseInput}`} />
              </label>
            )}
            {formMov.tipo_movimiento === '2' && (
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Monto USD (opcional, cobro mixto)</span>
                <input type="number" step="0.01" min="0" value={formMov.monto_usd} placeholder="0.00" onChange={(e) => setFormMov({ ...formMov, monto_usd: e.target.value })} className={`mt-1.5 ${claseInput}`} />
              </label>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Fecha *</span>
                <input required type="date" value={formMov.fecha_movimiento} onChange={(e) => setFormMov({ ...formMov, fecha_movimiento: e.target.value })} className={`mt-1.5 ${claseInput}`} />
              </label>
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Recibo / doc. de pago</span>
                <input value={formMov.numero_documento_pago} maxLength={20} onChange={(e) => setFormMov({ ...formMov, numero_documento_pago: e.target.value })} className={`mt-1.5 ${claseInput}`} />
              </label>
            </div>
            <p className="rounded-xl bg-white px-3 py-2 text-xs text-navy-700 ring-1 ring-navy-100">
              El cobro no puede superar el saldo pendiente. Los ajustes admiten valores negativos o positivos.
            </p>
          </div>
        </FormDrawer>
      )}

      {/* --- Confirmación: baja de documento --- */}
      {modalBaja && (
        <ConfirmDialog
          titulo="Eliminar documento"
          subtitulo={`${modalBaja.numero_documento ?? `#${modalBaja.id}`} · ${modalBaja.razon_social}`}
          textoConfirmar="Eliminar"
          procesando={eliminando}
          onClose={() => setModalBaja(null)}
          onConfirm={confirmarBaja}
        >
          <p>
            Se eliminará el documento de la cartera. Solo es posible si no tiene cobros ni ajustes
            registrados; en ese caso el backend lo rechazará.
          </p>
        </ConfirmDialog>
      )}
    </div>
  )
}
