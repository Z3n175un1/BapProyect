import { useCallback, useEffect, useState } from 'react'
import Icon from '../ui/Icon'
import FormDrawer from '../ui/FormDrawer'
import ConfirmDialog from '../ui/ConfirmDialog'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import {
  crearCliente,
  editarCliente,
  eliminarCliente,
  listarClientes,
  obtenerCatalogosClientes,
  type CatalogosClientes,
  type ClienteItem,
  type DatosCliente,
} from '../../services/clientesApi'
import { ApiError } from '../../services/http'

const LIMITE = 200

interface FormularioCliente {
  razon_social: string
  tipo_documento_id: number
  numero_documento: string
  tipo_cliente_id: number
  direccion: string
  email: string
  telefono_1: string
  telefono_2: string
}

const FORMULARIO_VACIO: FormularioCliente = {
  razon_social: '',
  tipo_documento_id: 0,
  numero_documento: '',
  tipo_cliente_id: 0,
  direccion: '',
  email: '',
  telefono_1: '',
  telefono_2: '',
}

/** Panel REAL del módulo gestión de clientes: alta, edición, baja y búsqueda. */
export default function GestionClientesModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()

  const [clientes, setClientes] = useState<ClienteItem[]>([])
  const [catalogos, setCatalogos] = useState<CatalogosClientes | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [aviso, setAviso] = useState<string | undefined>()

  const [busqueda, setBusqueda] = useState('')
  const [busquedaAplicada, setBusquedaAplicada] = useState('')

  /* Modal de alta/edición + confirmación de baja. */
  const [editando, setEditando] = useState<ClienteItem | null>(null)
  const [modalAbierto, setModalAbierto] = useState(false)
  const [formulario, setFormulario] = useState<FormularioCliente>(FORMULARIO_VACIO)
  const [guardando, setGuardando] = useState(false)
  const [eliminandoId, setEliminandoId] = useState<number | null>(null)
  const [modalBaja, setModalBaja] = useState<ClienteItem | null>(null)

  const listar = useCallback(async (busquedaActual: string) => {
    if (!token) return
    setCargando(true)
    setError(undefined)
    try {
      const datos = await listarClientes(token, busquedaActual || undefined)
      setClientes(datos.clientes.slice(0, LIMITE))
    } catch (excepcion) {
      setError(excepcion instanceof ApiError ? excepcion.message : 'No se pudo listar los clientes.')
    } finally {
      setCargando(false)
    }
  }, [token])

  useEffect(() => {
    void listar(busquedaAplicada)
  }, [listar, busquedaAplicada])

  /* Catálogos para los selectores del modal (sólo cuando se abre). */
  const abrirModal = async (cliente: ClienteItem | null) => {
    if (!token) return
    setAviso(undefined)
    setError(undefined)
    setEditando(cliente)
    setFormulario(
      cliente
        ? {
            razon_social: cliente.razon_social,
            tipo_documento_id: cliente.tipo_documento_id,
            numero_documento: cliente.numero_documento,
            tipo_cliente_id: cliente.tipo_cliente_id,
            direccion: cliente.direccion ?? '',
            email: cliente.email ?? '',
            telefono_1: cliente.telefono_1 ?? '',
            telefono_2: cliente.telefono_2 ?? '',
          }
        : FORMULARIO_VACIO,
    )
    setModalAbierto(true)
    if (!catalogos) {
      try {
        setCatalogos(await obtenerCatalogosClientes(token))
      } catch (excepcion) {
        setError(excepcion instanceof ApiError ? excepcion.message : 'No se pudieron cargar los catálogos.')
        setModalAbierto(false)
      }
    }
  }

  const guardar = async () => {
    if (!token) return
    if (formulario.tipo_documento_id === 0 || formulario.tipo_cliente_id === 0) {
      setError('Selecciona el tipo de documento y el tipo de cliente.')
      return
    }
    setGuardando(true)
    setError(undefined)
    try {
      const datos: DatosCliente = {
        razon_social: formulario.razon_social.trim(),
        tipo_documento_id: formulario.tipo_documento_id,
        numero_documento: formulario.numero_documento.trim(),
        tipo_cliente_id: formulario.tipo_cliente_id,
        direccion: formulario.direccion.trim() || null,
        email: formulario.email.trim() || null,
        telefono_1: formulario.telefono_1.trim() || null,
        telefono_2: formulario.telefono_2.trim() || null,
      }
      if (editando) {
        const actualizado = await editarCliente(token, editando.id, datos)
        setAviso(`Cliente actualizado: ${actualizado.razon_social}.`)
      } else {
        const nuevo = await crearCliente(token, datos)
        setAviso(`Cliente creado: ${nuevo.razon_social}.`)
      }
      setModalAbierto(false)
      setEditando(null)
      await listar(busquedaAplicada)
    } catch (excepcion) {
      setError(excepcion instanceof ApiError ? excepcion.message : 'No se pudo guardar el cliente.')
    } finally {
      setGuardando(false)
    }
  }

  const confirmarBaja = async () => {
    if (!token || !modalBaja) return
    setEliminandoId(modalBaja.id)
    setError(undefined)
    try {
      setAviso(await eliminarCliente(token, modalBaja.id))
      setModalBaja(null)
      await listar(busquedaAplicada)
    } catch (excepcion) {
      setError(excepcion instanceof ApiError ? excepcion.message : 'No se pudo eliminar el cliente.')
    } finally {
      setEliminandoId(null)
    }
  }

  const seleccionarTipoDocumento = (id: number) => {
    setFormulario((anterior) => ({ ...anterior, tipo_documento_id: id }))
  }

  const seleccionarTipoCliente = (id: number) => {
    setFormulario((anterior) => ({ ...anterior, tipo_cliente_id: id }))
  }

  const conEmail = clientes.filter((c) => c.email).length
  const conTelefono = clientes.filter((c) => c.telefono_1 || c.telefono_2).length

  return (
    <div className="space-y-6 animate-blurred-fade-in">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">{module.label}</h1>
          <p className="mt-1 max-w-2xl text-sm text-navy-500">{module.description}</p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-navy-700 ring-1 ring-navy-100">
          <Icon name="users" className="h-3.5 w-3.5 text-navy-400" />
          Datos servidos por el backend (test.clientes)
        </span>
      </header>

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={() => void abrirModal(null)}
          className="inline-flex items-center gap-2 rounded-full bg-navy-950 px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-navy-800"
        >
          <Icon name="plus" className="h-3.5 w-3.5" />
          Nuevo cliente
        </button>
      </div>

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

      {/* --- KPIs del padrón de clientes --- */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi titulo="Clientes mostrados" valor={String(clientes.length)} icono="users" aclaracion={busquedaAplicada ? `Filtro: “${busquedaAplicada}”` : undefined} />
        <Kpi titulo="Con correo registrado" valor={String(conEmail)} icono="mail" />
        <Kpi titulo="Con teléfono registrado" valor={String(conTelefono)} icono="phone" />
        <Kpi titulo="Límite de consulta" valor={String(LIMITE)} icono="database" aclaracion="Búsqueda aplica en el servidor" />
      </div>

      {/* --- Búsqueda + tabla --- */}
      <section className="rounded-2xl bg-white shadow-sm ring-1 ring-navy-100">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-100 px-5 py-4">
          <h2 className="text-xs font-bold uppercase tracking-widest text-navy-500">
            Padrón de clientes
          </h2>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              setBusquedaAplicada(busqueda.trim())
            }}
          >
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por razón social, documento o correo"
              className="w-72 rounded-lg border border-navy-200 px-3 py-1.5 text-sm text-navy-900 placeholder:text-navy-300 focus:border-pineapple-400 focus:outline-none focus:ring-2 focus:ring-pineapple-200"
              aria-label="Buscar clientes"
            />
            <button
              type="submit"
              className="rounded-lg bg-navy-950 px-3.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-navy-800"
            >
              Buscar
            </button>
          </form>
        </header>

        <div className="overflow-x-auto">
          {cargando ? (
            <div className="flex w-full items-center justify-center gap-3 py-14 text-sm font-medium text-navy-400">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
              Cargando clientes…
            </div>
          ) : clientes.length === 0 ? (
            <p className="py-14 text-center text-sm text-navy-500">
              {busquedaAplicada ? 'No hay clientes que coincidan con la búsqueda.' : 'Aún no hay clientes registrados.'}
            </p>
          ) : (
            <table className="w-full min-w-320 text-left text-sm">
              <thead>
                <tr className="border-b border-navy-100 text-[11px] uppercase tracking-widest text-navy-400">
                  <th scope="col" className="px-5 py-3 font-bold">Razón social</th>
                  <th scope="col" className="px-4 py-3 font-bold">Documento</th>
                  <th scope="col" className="px-4 py-3 font-bold">Tipo de cliente</th>
                  <th scope="col" className="px-4 py-3 font-bold">Contacto</th>
                  <th scope="col" className="px-5 py-3 text-right font-bold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-50">
                {clientes.map((cliente) => (
                  <tr key={cliente.id} className="transition-colors hover:bg-navy-50/50">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-navy-900">{cliente.razon_social}</p>
                      {cliente.direccion && (
                        <p className="truncate text-xs text-navy-400">{cliente.direccion}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center rounded-full bg-navy-50 px-2.5 py-1 text-[11px] font-semibold text-navy-600 ring-1 ring-navy-100">
                        {cliente.tipo_documento}
                      </span>
                      <p className="mt-1 font-medium tabular-nums text-navy-800">{cliente.numero_documento}</p>
                    </td>
                    <td className="px-4 py-3 text-navy-700">{cliente.tipo_cliente}</td>
                    <td className="px-4 py-3">
                      <p className="text-xs text-navy-700">{cliente.email ?? '—'}</p>
                      <p className="text-xs tabular-nums text-navy-500">
                        {[cliente.telefono_1, cliente.telefono_2].filter(Boolean).join(' · ') || '—'}
                      </p>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void abrirModal(cliente)}
                          title="Editar cliente"
                          aria-label={`Editar ${cliente.razon_social}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-navy-400 transition-colors hover:bg-navy-100 hover:text-navy-800"
                        >
                          <Icon name="edit" className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAviso(undefined)
                            setModalBaja(cliente)
                          }}
                          title="Eliminar cliente"
                          aria-label={`Eliminar ${cliente.razon_social}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-400 transition-colors hover:bg-red-50 hover:text-red-600"
                        >
                          <Icon name="trash-2" className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <p className="text-xs text-navy-400">
        La unicidad (tipo de documento + número) la valida el backend (409); los catálogos provienen
        de test.tipos_documento y test.tipo_clientes. Máximo {LIMITE} resultados por consulta.
      </p>

      {/* --- Panel lateral: alta / edición de cliente --- */}
      {modalAbierto && (
        <FormDrawer
          titulo={editando ? 'Editar cliente' : 'Nuevo cliente'}
          subtitulo={editando ? `ID ${editando.id} · ${editando.razon_social}` : 'Registro del padrón de cuentas por cobrar.'}
          textoEnviar={editando ? 'Guardar cambios' : 'Crear cliente'}
          enviando={guardando}
          onClose={() => setModalAbierto(false)}
          onSubmit={(e) => {
            e.preventDefault()
            void guardar()
          }}
          ancho="md"
        >
          <div className="space-y-4">
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Razón social *</span>
              <input
                required
                maxLength={50}
                value={formulario.razon_social}
                onChange={(e) => setFormulario((a) => ({ ...a, razon_social: e.target.value }))}
                placeholder="Ej.: Imprenta La Razón SRL"
                className="mt-1.5 w-full rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-300 focus:border-pineapple-400 focus:outline-none focus:ring-2 focus:ring-pineapple-200"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Tipo de documento *</span>
                <select
                  required
                  value={formulario.tipo_documento_id}
                  onChange={(e) => seleccionarTipoDocumento(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm text-navy-900 focus:border-pineapple-400 focus:outline-none focus:ring-2 focus:ring-pineapple-200"
                >
                  <option value={0} disabled>Seleccionar…</option>
                  {catalogos?.tipos_documento.map((tipo) => (
                    <option key={tipo.id} value={tipo.id}>{tipo.descripcion}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Número de documento *</span>
                <input
                  required
                  maxLength={12}
                  value={formulario.numero_documento}
                  onChange={(e) => setFormulario((a) => ({ ...a, numero_documento: e.target.value }))}
                  placeholder="1023456789"
                  className="mt-1.5 w-full rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-sm tabular-nums text-navy-900 placeholder:text-navy-300 focus:border-pineapple-400 focus:outline-none focus:ring-2 focus:ring-pineapple-200"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Tipo de cliente *</span>
              <select
                required
                value={formulario.tipo_cliente_id}
                onChange={(e) => seleccionarTipoCliente(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm text-navy-900 focus:border-pineapple-400 focus:outline-none focus:ring-2 focus:ring-pineapple-200"
              >
                <option value={0} disabled>Seleccionar…</option>
                {catalogos?.tipos_cliente.map((tipo) => (
                  <option key={tipo.id} value={tipo.id}>{tipo.descripcion}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Dirección</span>
              <input
                maxLength={50}
                value={formulario.direccion}
                onChange={(e) => setFormulario((a) => ({ ...a, direccion: e.target.value }))}
                placeholder="Ej.: Av. Camacho 456"
                className="mt-1.5 w-full rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-300 focus:border-pineapple-400 focus:outline-none focus:ring-2 focus:ring-pineapple-200"
              />
            </label>

            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Correo electrónico</span>
              <input
                type="email"
                maxLength={80}
                value={formulario.email}
                onChange={(e) => setFormulario((a) => ({ ...a, email: e.target.value }))}
                placeholder="facturas@empresa.bo"
                className="mt-1.5 w-full rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-300 focus:border-pineapple-400 focus:outline-none focus:ring-2 focus:ring-pineapple-200"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Teléfono 1</span>
                <input
                  maxLength={12}
                  value={formulario.telefono_1}
                  onChange={(e) => setFormulario((a) => ({ ...a, telefono_1: e.target.value }))}
                  placeholder="77712345"
                  className="mt-1.5 w-full rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-sm tabular-nums text-navy-900 placeholder:text-navy-300 focus:border-pineapple-400 focus:outline-none focus:ring-2 focus:ring-pineapple-200"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Teléfono 2</span>
                <input
                  maxLength={12}
                  value={formulario.telefono_2}
                  onChange={(e) => setFormulario((a) => ({ ...a, telefono_2: e.target.value }))}
                  placeholder="2211223"
                  className="mt-1.5 w-full rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-sm tabular-nums text-navy-900 placeholder:text-navy-300 focus:border-pineapple-400 focus:outline-none focus:ring-2 focus:ring-pineapple-200"
                />
              </label>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl bg-white p-3 text-xs text-navy-700 ring-1 ring-navy-100">
              <Icon name="alert-triangle" className="mt-0.5 h-4 w-4 shrink-0 text-pineapple-600" />
              <p>
                No pueden repetirse tipo y número de documento; el backend responderá 409 si el
                documento ya está registrado para otro cliente.
              </p>
            </div>
          </div>
        </FormDrawer>
      )}

      {/* --- Confirmación de baja --- */}
      {modalBaja && (
        <ConfirmDialog
          titulo="Eliminar cliente"
          subtitulo="Esta acción no se puede deshacer."
          textoConfirmar="Eliminar"
          procesando={eliminandoId !== null}
          onClose={() => setModalBaja(null)}
          onConfirm={confirmarBaja}
        >
          <p className="text-sm text-navy-700">
            ¿Eliminar a <strong className="text-navy-950">{modalBaja.razon_social}</strong> ({modalBaja.tipo_documento}{' '}
            {modalBaja.numero_documento}) del padrón?
          </p>
          <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-red-50 p-3 text-xs text-red-700 ring-1 ring-red-200">
            <Icon name="alert-triangle" className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Si el cliente ya tiene documentos de venta asociados, el backend rechazará la
              eliminación (FK restrictiva).
            </p>
          </div>
        </ConfirmDialog>
      )}
    </div>
  )
}

function Kpi({ titulo, valor, icono, aclaracion }: {
  titulo: string
  valor: string
  icono: 'users' | 'mail' | 'phone' | 'database'
  aclaracion?: string
}) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-navy-100">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-50 text-navy-500 ring-1 ring-navy-200">
          <Icon name={icono} className="h-4 w-4" />
        </span>
        <p className="text-xs font-bold uppercase tracking-widest text-navy-500">{titulo}</p>
      </div>
      <p className="mt-3 text-xl font-bold text-navy-950">{valor}</p>
      {aclaracion && <p className="mt-0.5 truncate text-xs text-navy-400">{aclaracion}</p>}
    </div>
  )
}
