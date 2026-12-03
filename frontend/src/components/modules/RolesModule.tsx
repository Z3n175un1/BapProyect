import { useCallback, useEffect, useState, type FormEvent } from 'react'
import Icon from '../ui/Icon'
import FormDrawer from '../ui/FormDrawer'
import ConfirmDialog from '../ui/ConfirmDialog'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import {
  crearRol,
  editarRol,
  eliminarRol,
  listarRoles,
  type ListadoRoles,
  type Rol,
} from '../../services/rolesApi'

const claseInput =
  'w-full rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-300 focus:border-pineapple-400 focus:outline-none focus:ring-2 focus:ring-pineapple-200'

interface FormRol {
  id: number | null
  codigo: string
  nombre: string
  descripcion: string
  modulos: Set<number>
  permisos: Set<number>
}

/** Panel REAL del módulo creacion_roles: roles con su matriz de
 *  módulos y permisos. El rol Administrador está protegido. */
export default function RolesModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()

  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [aviso, setAviso] = useState<string | undefined>()
  const [datos, setDatos] = useState<ListadoRoles | null>(null)
  const [expandido, setExpandido] = useState<number | null>(null)

  const [form, setForm] = useState<FormRol | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [modalBaja, setModalBaja] = useState<Rol | null>(null)
  const [eliminando, setEliminando] = useState(false)

  const listar = useCallback(async () => {
    if (!token) return
    setCargando(true)
    setError(undefined)
    try {
      setDatos(await listarRoles(token))
    } catch (excepcion) {
      setError(excepcion instanceof Error ? excepcion.message : 'No se pudo listar los roles.')
    } finally {
      setCargando(false)
    }
  }, [token])

  useEffect(() => {
    void listar()
  }, [listar])

  const abrirNuevo = () => {
    setAviso(undefined)
    setForm({ id: null, codigo: '', nombre: '', descripcion: '', modulos: new Set(), permisos: new Set() })
  }

  const abrirEditar = (rol: Rol) => {
    setAviso(undefined)
    setForm({
      id: rol.id,
      codigo: rol.codigo,
      nombre: rol.nombre,
      descripcion: rol.descripcion,
      modulos: new Set(rol.modulos),
      permisos: new Set(rol.permisos),
    })
  }

  const alternar = (conjunto: Set<number>, id: number): Set<number> => {
    const copia = new Set(conjunto)
    if (copia.has(id)) copia.delete(id)
    else copia.add(id)
    return copia
  }

  const permisosPorModulo = new Map<number, ListadoRoles['permisos']>()
  datos?.permisos.forEach((p) => {
    const grupo = permisosPorModulo.get(p.modulo_id) ?? []
    grupo.push(p)
    permisosPorModulo.set(p.modulo_id, grupo)
  })

  const guardar = async (e: FormEvent) => {
    e.preventDefault()
    if (!token || !form) return
    setGuardando(true)
    setError(undefined)
    try {
      const payload = {
        codigo: form.codigo.trim().toUpperCase(),
        nombre: form.nombre.trim(),
        descripcion: form.descripcion.trim(),
        modulos: [...form.modulos],
        permisos: [...form.permisos],
      }
      setAviso(
        form.id === null
          ? (await crearRol(token, payload)).message
          : await editarRol(token, form.id, payload),
      )
      setForm(null)
      await listar()
    } catch (excepcion) {
      setError(excepcion instanceof Error ? excepcion.message : 'No se pudo guardar el rol.')
    } finally {
      setGuardando(false)
    }
  }

  const confirmarBaja = async () => {
    if (!token || !modalBaja) return
    setEliminando(true)
    setError(undefined)
    try {
      setAviso(await eliminarRol(token, modalBaja.id))
      setModalBaja(null)
      await listar()
    } catch (excepcion) {
      setError(excepcion instanceof Error ? excepcion.message : 'No se pudo eliminar el rol.')
    } finally {
      setEliminando(false)
    }
  }

  return (
    <div className="space-y-6 animate-blurred-fade-in">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">{module.label}</h1>
          <p className="mt-1 max-w-2xl text-sm text-navy-500">{module.description}</p>
        </div>
        <button
          type="button"
          onClick={abrirNuevo}
          className="inline-flex items-center gap-2 rounded-full bg-pineapple-400 px-4 py-1.5 text-xs font-bold text-navy-950 shadow-sm transition-colors hover:bg-pineapple-500"
        >
          <Icon name="plus" className="h-3.5 w-3.5" />
          Nuevo rol
        </button>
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

      <section className="rounded-2xl bg-white shadow-sm ring-1 ring-navy-100">
        {cargando ? (
          <div className="flex items-center justify-center gap-3 py-14 text-sm font-medium text-navy-400">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
            Cargando roles…
          </div>
        ) : (
          <ul className="divide-y divide-navy-50">
            {datos?.roles.map((rol) => (
              <li key={rol.id} className="px-4 py-4 transition-colors hover:bg-navy-50/40">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${
                    rol.es_administrador
                      ? 'bg-pineapple-50 text-pineapple-600 ring-pineapple-200'
                      : 'bg-navy-50 text-navy-500 ring-navy-100'
                  }`}>
                    <Icon name="shield" className="h-5 w-5" />
                  </span>
                  <div className="min-w-48 flex-1">
                    <p className="flex items-center gap-2 text-sm font-bold text-navy-900">
                      {rol.nombre}
                      <span className="rounded bg-navy-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-navy-500 ring-1 ring-navy-100">
                        {rol.codigo}
                      </span>
                      {rol.es_administrador && (
                        <span className="rounded bg-pineapple-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-pineapple-700 ring-1 ring-pineapple-200">
                          Protegido
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-navy-500">{rol.descripcion}</p>
                  </div>
                  <span className="text-xs text-navy-500">
                    {rol.modulos.length} módulos · {rol.usuarios_count} usuarios
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setExpandido(expandido === rol.id ? null : rol.id)}
                      title="Ver detalle de módulos"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-navy-400 transition-colors hover:bg-navy-100 hover:text-navy-800"
                    >
                      <Icon name={expandido === rol.id ? 'chevron-down' : 'clipboard'} className="h-4 w-4" />
                    </button>
                    {rol.es_administrador ? (
                      <span className="inline-flex h-8 items-center px-3 text-[11px] font-semibold text-navy-300">No editable</span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => abrirEditar(rol)}
                          title="Editar rol"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-navy-400 transition-colors hover:bg-navy-100 hover:text-navy-800"
                        >
                          <Icon name="edit" className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAviso(undefined)
                            setModalBaja(rol)
                          }}
                          disabled={rol.usuarios_count > 0}
                          title={rol.usuarios_count > 0 ? 'Tiene usuarios asignados' : 'Eliminar rol'}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-navy-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                        >
                          <Icon name="trash-2" className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {expandido === rol.id && (
                  <div className="mt-3 rounded-xl bg-navy-50/70 p-4">
                    <p className="text-xs font-bold uppercase tracking-widest text-navy-400">Módulos del rol</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {rol.modulos.length === 0 ? (
                        <span className="text-xs text-navy-400">Sin módulos asignados.</span>
                      ) : (
                        rol.modulos.map((moduloId) => {
                          const catalogo = datos?.modulos.find((m) => m.id === moduloId)
                          return (
                            <span key={moduloId} className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-navy-700 ring-1 ring-navy-100">
                              {catalogo?.nombre ?? `#${moduloId}`}
                            </span>
                          )
                        })
                      )}
                    </div>
                    <p className="mt-3 text-xs font-bold uppercase tracking-widest text-navy-400">Permisos finos</p>
                    <p className="mt-1 text-xs text-navy-500">
                      {rol.permisos.length === 0 ? 'Sin permisos finos asignados.' : `${rol.permisos.length} permisos asignados.`}
                    </p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* --- Panel lateral: crear / editar rol --- */}
      {form && (
        <FormDrawer
          titulo={form.id === null ? 'Nuevo rol' : `Editar rol #${form.id}`}
          subtitulo="Define el código, los módulos visibles y los permisos finos."
          textoEnviar={form.id === null ? 'Crear rol' : 'Guardar cambios'}
          enviando={guardando}
          onClose={() => setForm(null)}
          onSubmit={guardar}
          ancho="xl"
        >
          <div className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Código *</span>
                <input required value={form.codigo} maxLength={20} pattern="[A-Za-z0-9_]+" placeholder="SUPERVISOR" onChange={(e) => setForm({ ...form, codigo: e.target.value })} className={`mt-1.5 ${claseInput}`} />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Nombre *</span>
                <input required value={form.nombre} maxLength={40} placeholder="Supervisor" onChange={(e) => setForm({ ...form, nombre: e.target.value })} className={`mt-1.5 ${claseInput}`} />
              </label>
            </div>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-navy-500">Descripción *</span>
              <input required value={form.descripcion} maxLength={255} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} className={`mt-1.5 ${claseInput}`} />
            </label>

            <div className="rounded-xl bg-white p-4 ring-1 ring-navy-100">
              <p className="text-xs font-bold uppercase tracking-widest text-navy-500">Módulos ({form.modulos.size})</p>
              <div className="mt-2 grid max-h-44 gap-1 overflow-y-auto sm:grid-cols-3">
                {datos?.modulos.map((m) => (
                  <label key={m.id} className="flex cursor-pointer items-center gap-2 text-xs text-navy-800">
                    <input
                      type="checkbox"
                      checked={form.modulos.has(m.id)}
                      onChange={() => setForm({ ...form, modulos: alternar(form.modulos, m.id) })}
                      className="h-3.5 w-3.5 accent-pineapple-400"
                    />
                    {m.nombre}
                  </label>
                ))}
              </div>
            </div>

            {datos && datos.permisos.length > 0 && (
              <div className="rounded-xl bg-white p-4 ring-1 ring-navy-100">
                <p className="text-xs font-bold uppercase tracking-widest text-navy-500">Permisos finos ({form.permisos.size})</p>
                <div className="mt-2 max-h-44 space-y-3 overflow-y-auto">
                  {[...new Set(datos.permisos.map((p) => p.modulo_id))].map((moduloId) => {
                    const grupo = permisosPorModulo.get(moduloId) ?? []
                    const moduloNombre = grupo[0]?.modulo_nombre ?? `#${moduloId}`
                    const todos = grupo.every((p) => form.permisos.has(p.id))
                    return (
                      <div key={moduloId}>
                        <label className="flex items-center gap-2 text-xs font-bold text-navy-700">
                          <input
                            type="checkbox"
                            checked={todos}
                            onChange={() => {
                              const copia = new Set(form.permisos)
                              grupo.forEach((p) => (todos ? copia.delete(p.id) : copia.add(p.id)))
                              setForm({ ...form, permisos: copia })
                            }}
                            className="h-3.5 w-3.5 accent-pineapple-400"
                          />
                          {moduloNombre}
                        </label>
                        <div className="mt-1 grid gap-1 pl-6 sm:grid-cols-2">
                          {grupo.map((p) => (
                            <label key={p.id} className="flex cursor-pointer items-center gap-2 text-[11px] text-navy-600">
                              <input
                                type="checkbox"
                                checked={form.permisos.has(p.id)}
                                onChange={() => setForm({ ...form, permisos: alternar(form.permisos, p.id) })}
                                className="h-3 w-3 accent-pineapple-400"
                              />
                              {p.nombre}
                            </label>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </FormDrawer>
      )}

      {/* --- Confirmación: baja de rol --- */}
      {modalBaja && (
        <ConfirmDialog
          titulo="Eliminar rol"
          subtitulo={`${modalBaja.nombre} (${modalBaja.codigo})`}
          textoConfirmar="Eliminar"
          procesando={eliminando}
          onClose={() => setModalBaja(null)}
          onConfirm={confirmarBaja}
        >
          <p>Se eliminará el rol y su matriz de módulos y permisos. No es posible si tiene usuarios asignados.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
