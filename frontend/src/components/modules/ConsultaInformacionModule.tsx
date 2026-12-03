import { useCallback, useEffect, useState } from 'react'
import Icon from '../ui/Icon'
import type { ModuleLink } from '../../types/dashboard'
import { useAuth } from '../../context/AuthContext'
import { consultarInformacion, type InformacionRespuesta } from '../../services/consultasApi'
import { ApiError } from '../../services/http'
import { Banner, Cargando, Kpi, Panel, Vacio, bs } from './ModulePrimitives'

export default function ConsultaInformacionModule({ module }: { module: ModuleLink }) {
  const { token } = useAuth()
  const [datos, setDatos] = useState<InformacionRespuesta | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | undefined>()
  const [busqueda, setBusqueda] = useState('')
  const [aplicada, setAplicada] = useState('')

  const cargar = useCallback(async (texto: string) => {
    if (!token) return
    setCargando(true)
    setError(undefined)
    try {
      setDatos(await consultarInformacion(token, texto))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo consultar la información.')
    } finally {
      setCargando(false)
    }
  }, [token])

  useEffect(() => { void cargar(aplicada) }, [cargar, aplicada])

  return (
    <div className="animate-blurred-fade-in space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">{module.label}</h1>
        <p className="mt-1 max-w-2xl text-sm text-navy-500">{module.description}</p>
      </header>
      {error && <Banner tipo="error">{error}</Banner>}

      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => { e.preventDefault(); setAplicada(busqueda.trim()) }}
      >
        <div className="relative flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-300" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar cliente por razón social, documento o correo…"
            className="w-full rounded-xl border border-navy-200 py-2.5 pl-10 pr-3 text-sm"
            aria-label="Buscar información"
          />
        </div>
        <button type="submit" className="rounded-xl bg-navy-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800">Buscar</button>
        {aplicada && (
          <button type="button" onClick={() => { setBusqueda(''); setAplicada('') }} className="rounded-xl border border-navy-200 px-4 py-2.5 text-sm font-semibold text-navy-600 hover:bg-navy-50">Limpiar</button>
        )}
      </form>

      {datos && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi titulo="Clientes" valor={String(datos.resumen.clientes)} icono="users" />
          <Kpi titulo="Documentos" valor={String(datos.resumen.documentos)} icono="receipt" />
          <Kpi titulo="Saldo BOB" valor={bs(datos.resumen.saldo_bob)} icono="wallet" />
          <Kpi titulo="Saldo USD" valor={bs(datos.resumen.saldo_usd, 'USD')} icono="wallet" />
        </div>
      )}

      {cargando ? (
        <Cargando texto="Consultando información…" />
      ) : !datos || datos.clientes.length === 0 ? (
        <Panel titulo="Resultados"><Vacio texto={aplicada ? 'No hay coincidencias para la búsqueda.' : 'Escribe un criterio para consultar clientes y saldos.'} /></Panel>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {datos.clientes.map((cliente) => (
            <article key={cliente.id} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-navy-100">
              <header className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-navy-900">{cliente.razon_social}</h2>
                  <p className="mt-0.5 text-xs text-navy-500">
                    {cliente.tipo_documento} {cliente.numero_documento ?? '—'} · {cliente.tipo_cliente}
                  </p>
                  <p className="mt-1 text-xs text-navy-400">{cliente.email ?? 'Sin correo'} · {cliente.telefono ?? 'Sin teléfono'}</p>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ring-1 ${cliente.saldo_total > 0 ? 'bg-pineapple-50 text-pineapple-700 ring-pineapple-200' : 'bg-emerald-50 text-emerald-700 ring-emerald-200'}`}>
                  {cliente.saldo_total > 0 ? `Saldo ${bs(cliente.saldo_total)}` : 'Sin saldo'}
                </span>
              </header>
              {cliente.documentos.length > 0 ? (
                <ul className="mt-4 divide-y divide-navy-50">
                  {cliente.documentos.map((doc) => (
                    <li key={doc.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium text-navy-800">{doc.codigo} {doc.numero_documento ?? `#${doc.id}`}</p>
                        <p className="text-xs text-navy-400">{doc.fecha}{doc.vencimiento ? ` · vence ${doc.vencimiento}` : ''}</p>
                      </div>
                      <div className="text-right">
                        <p className="tabular-nums text-navy-700">{bs(doc.monto, doc.moneda)}</p>
                        <p className={`text-xs font-semibold tabular-nums ${doc.saldo > 0 ? 'text-pineapple-700' : 'text-emerald-600'}`}>Saldo {bs(doc.saldo, doc.moneda)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-xs text-navy-400">Sin documentos registrados.</p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
