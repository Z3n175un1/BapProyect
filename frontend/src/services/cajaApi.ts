import { apiRequest } from './http'

export interface MovimientoCaja {
  id: number
  fecha: string
  concepto: string
  monto: number
  moneda: number
  moneda_descripcion: string
  referencia: string | null
  usuario: string | null
}

export interface SaldoCaja {
  ingresos_bob: number
  ingresos_usd: number
  egresos_bob: number
  egresos_usd: number
  saldo_bob: number
  saldo_usd: number
}

export interface ListadoCaja {
  tipo: 'INGRESO' | 'EGRESO'
  total: number
  saldo: SaldoCaja
  filtrado: { total_bob: number; total_usd: number }
  movimientos: MovimientoCaja[]
}

export interface FiltrosCaja {
  desde?: string
  hasta?: string
  busqueda?: string
}

export interface DatosMovimientoCaja {
  fecha: string
  concepto: string
  monto: number
  moneda: number
  referencia: string | null
}

function query(filtros: FiltrosCaja): string {
  const partes = new URLSearchParams()
  if (filtros.desde) partes.set('desde', filtros.desde)
  if (filtros.hasta) partes.set('hasta', filtros.hasta)
  if (filtros.busqueda?.trim()) partes.set('busqueda', filtros.busqueda.trim())
  const texto = partes.toString()
  return texto ? `?${texto}` : ''
}

export function listarCaja(
  token: string,
  tipo: 'INGRESO' | 'EGRESO',
  filtros: FiltrosCaja = {},
): Promise<ListadoCaja> {
  const ruta = tipo === 'INGRESO' ? '/caja/ingresos' : '/caja/egresos'
  return apiRequest<ListadoCaja>(`${ruta}${query(filtros)}`, { token })
}

export function registrarCaja(
  token: string,
  tipo: 'INGRESO' | 'EGRESO',
  datos: DatosMovimientoCaja,
): Promise<{ message: string; movimiento_id: number }> {
  const ruta = tipo === 'INGRESO' ? '/caja/ingresos' : '/caja/egresos'
  return apiRequest<{ message: string; movimiento_id: number }>(ruta, {
    method: 'POST',
    token,
    body: datos,
  })
}
