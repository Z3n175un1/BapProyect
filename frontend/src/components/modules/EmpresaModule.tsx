import { useCallback, useEffect, useState } from 'react'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import FormDrawer from '../ui/FormDrawer'
import {
  actualizarEmpresa,
  obtenerEmpresa,
  type Empresa,
} from '../../services/empresaApi'
import { ApiError } from '../../services/http'
import { Banner, Cargando, Panel, Vacio, inputClase, labelClase } from './ModulePrimitives'

const CAMPOS: Array<{ key: keyof Empresa; label: string }> = [
  { key: 'razon_social', label: 'Razón social' },
  { key: 'nit', label: 'NIT' },
  { key: 'telefono', label: 'Teléfono' },
  { key: 'correo', label: 'Correo' },
  { key: 'direccion', label: 'Dirección' },
  { key: 'pais', label: 'País' },
  { key: 'departamento', label: 'Departamento' },
  { key: 'ciudad', label: 'Ciudad' },
  { key: 'zona', label: 'Zona' },
]

const vacio = {
  razon_social: '',
  telefono: '',
  correo: '',
  direccion: '',
  pais: '',
  departamento: '',
  ciudad: '',
  zona: '',
}

export default function EmpresaModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [empresa, setEmpresa] = useState<Empresa | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [aviso, setAviso] = useState<string | undefined>()
  const [editando, setEditando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [form, setForm] = useState(vacio)

  const cargar = useCallback(async () => {
    if (!token) return
    setCargando(true)
    try {
      const r = await obtenerEmpresa(token)
      setEmpresa(r.empresa)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cargar la información de la empresa.')
    } finally {
      setCargando(false)
    }
  }, [token])

  useEffect(() => {
    void cargar()
  }, [cargar])

  const abrir = () => {
    if (!empresa) return
    setForm({
      razon_social: empresa.razon_social,
      telefono: empresa.telefono ?? '',
      correo: empresa.correo ?? '',
      direccion: empresa.direccion ?? '',
      pais: empresa.pais ?? '',
      departamento: empresa.departamento ?? '',
      ciudad: empresa.ciudad ?? '',
      zona: empresa.zona ?? '',
    })
    setEditando(true)
  }

  const guardar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!token) return
    setGuardando(true)
    setError(undefined)
    try {
      const r = await actualizarEmpresa(token, {
        razon_social: form.razon_social.trim(),
        telefono: form.telefono.trim() || null,
        correo: form.correo.trim() || null,
        direccion: form.direccion.trim() || null,
        pais: form.pais.trim() || null,
        departamento: form.departamento.trim() || null,
        ciudad: form.ciudad.trim() || null,
        zona: form.zona.trim() || null,
      })
      setAviso(r.message)
      setEditando(false)
      await cargar()
    } catch (ex) {
      setError(ex instanceof ApiError ? ex.message : 'No se pudo actualizar la empresa.')
    } finally {
      setGuardando(false)
    }
  }

  const valor = (e: Empresa, key: keyof Empresa) => {
    const v = e[key]
    return v === null || v === '' ? '—' : String(v)
  }

  return (
    <div className="animate-blurred-fade-in space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">{module.label}</h1>
          <p className="mt-1 max-w-2xl text-sm text-navy-500">{module.description}</p>
        </div>
        {empresa && (
          <button
            type="button"
            onClick={abrir}
            className="inline-flex items-center gap-2 rounded-full bg-navy-950 px-4 py-1.5 text-xs font-semibold text-white hover:bg-navy-800"
          >
            Editar información
          </button>
        )}
      </header>

      {aviso && <Banner tipo="ok">{aviso}</Banner>}
      {error && <Banner tipo="error">{error}</Banner>}

      {cargando ? (
        <Cargando />
      ) : empresa ? (
        <Panel titulo="Información empresarial">
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            {CAMPOS.map((campo) => (
              <div key={campo.key} className="rounded-xl bg-navy-50/60 px-4 py-3">
                <p className="text-[11px] font-bold uppercase tracking-widest text-navy-400">{campo.label}</p>
                <p className="mt-1 truncate text-sm font-medium text-navy-900" title={valor(empresa, campo.key)}>
                  {valor(empresa, campo.key)}
                </p>
              </div>
            ))}
            <div className="rounded-xl bg-navy-50/60 px-4 py-3">
              <p className="text-[11px] font-bold uppercase tracking-widest text-navy-400">Estado</p>
              <p className="mt-1 text-sm font-medium text-navy-900">{empresa.activo ? 'Activa' : 'Inactiva'}</p>
            </div>
          </div>
        </Panel>
      ) : (
        <Vacio texto="No se encontró una empresa asociada a tu cuenta." />
      )}

      {editando && (
        <FormDrawer
          titulo="Editar información empresarial"
          subtitulo="Solo se actualizarán los datos autorizados de tu empresa."
          textoEnviar="Guardar cambios"
          enviando={guardando}
          onClose={() => setEditando(false)}
          onSubmit={guardar}
        >
          <div className="space-y-4">
            <label className="block">
              <span className={labelClase}>Razón social *</span>
              <input
                required
                maxLength={160}
                value={form.razon_social}
                onChange={(e) => setForm((f) => ({ ...f, razon_social: e.target.value }))}
                className={`mt-1.5 ${inputClase}`}
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={labelClase}>Teléfono</span>
                <input
                  maxLength={20}
                  value={form.telefono}
                  onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))}
                  className={`mt-1.5 ${inputClase}`}
                />
              </label>
              <label className="block">
                <span className={labelClase}>Correo</span>
                <input
                  type="email"
                  maxLength={120}
                  value={form.correo}
                  onChange={(e) => setForm((f) => ({ ...f, correo: e.target.value }))}
                  className={`mt-1.5 ${inputClase}`}
                />
              </label>
            </div>
            <label className="block">
              <span className={labelClase}>Dirección</span>
              <input
                maxLength={200}
                value={form.direccion}
                onChange={(e) => setForm((f) => ({ ...f, direccion: e.target.value }))}
                className={`mt-1.5 ${inputClase}`}
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={labelClase}>País</span>
                <input
                  maxLength={60}
                  value={form.pais}
                  onChange={(e) => setForm((f) => ({ ...f, pais: e.target.value }))}
                  className={`mt-1.5 ${inputClase}`}
                />
              </label>
              <label className="block">
                <span className={labelClase}>Departamento</span>
                <input
                  maxLength={80}
                  value={form.departamento}
                  onChange={(e) => setForm((f) => ({ ...f, departamento: e.target.value }))}
                  className={`mt-1.5 ${inputClase}`}
                />
              </label>
              <label className="block">
                <span className={labelClase}>Ciudad</span>
                <input
                  maxLength={80}
                  value={form.ciudad}
                  onChange={(e) => setForm((f) => ({ ...f, ciudad: e.target.value }))}
                  className={`mt-1.5 ${inputClase}`}
                />
              </label>
              <label className="block">
                <span className={labelClase}>Zona</span>
                <input
                  maxLength={120}
                  value={form.zona}
                  onChange={(e) => setForm((f) => ({ ...f, zona: e.target.value }))}
                  className={`mt-1.5 ${inputClase}`}
                />
              </label>
            </div>
            <p className="rounded-xl bg-pineapple-50 px-4 py-2.5 text-xs text-pineapple-800 ring-1 ring-pineapple-200">
              Para la ubicación debes indicar al menos país y ciudad. El NIT no es editable.
            </p>
          </div>
        </FormDrawer>
      )}
    </div>
  )
}
