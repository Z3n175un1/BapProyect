import { apiDescarga, apiRequest } from './http'

/** Módulo `reporte_global` — reporte operativo unificado por rol. */

export type SeccionReporte =
  | 'cuentas_por_pagar'
  | 'cuentas_por_cobrar'
  | 'ventas'
  | 'compras'
  | 'caja'
  | 'contabilidad'

export interface FiltrosReporteGlobal {
  secciones: SeccionReporte[]
  desde?: string
  hasta?: string
}

export interface FilaCxp {
  id: number
  fecha: string
  fecha_vencimiento: string | null
  numero_documento: string | null
  proveedor: string
  moneda: string
  total: number
  pagado: number
  saldo: number
  estado: string
}

export interface FilaCxc {
  id: number
  fecha: string
  fecha_vencimiento: string | null
  numero_documento: string | null
  cliente: string
  moneda: string
  total: number
  cobrado: number
  saldo: number
  estado: string
  vencido: boolean
}

export interface FilaCompra {
  id: number
  fecha: string
  numero_documento: string | null
  proveedor: string
  tipo: string
  moneda: string
  monto_bob: number | null
  monto_usd: number | null
  estado: string
}

export interface FilaCaja {
  id: number
  fecha: string
  caja: string
  tipo: string
  monto: number
  concepto: string | null
  referencia: string | null
}

export interface ReporteGlobal {
  filtros: {
    secciones: SeccionReporte[]
    desde: string | null
    hasta: string | null
    empresas: number
  }
  secciones: {
    cuentas_por_pagar?: {
      resumen: { documentos: number; pendientes: number; pagadas: number; total_bob: number; pagado_bob: number; saldo_bob: number }
      filas: FilaCxp[]
    }
    cuentas_por_cobrar?: {
      resumen: { documentos: number; saldados: number; vencidos: number; cartera_bob: number; cartera_usd: number; cobrado_bob: number; cobrado_usd: number }
      filas: FilaCxc[]
    }
    ventas?: {
      resumen: { documentos: number; total_bob: number; total_usd: number }
      por_mes: Array<{ mes: string; documentos: number; total_bob: number; total_usd: number }>
    }
    compras?: {
      resumen: { compras: number; total_bob: number; total_usd: number; pendientes: number; parciales: number; pagadas: number }
      filas: FilaCompra[]
    }
    caja?: {
      resumen: { movimientos: number; ingresos_bob: number; egresos_bob: number; saldo_bob: number }
      por_caja: Array<{ caja: string; ingresos: number; egresos: number; saldo: number }>
      filas: FilaCaja[]
    }
    contabilidad?: {
      resumen: { activo: number; pasivo: number; patrimonio: number; ingresos: number; gastos: number; resultado: number }
      comprobacion: Array<{
        cuenta_codigo: string
        cuenta_nombre: string
        naturaleza: string
        total_debe: number
        total_haber: number
        saldo_deudor: number
        saldo_acreedor: number
      }>
      resultados: Array<{ cuenta_codigo: string; cuenta_nombre: string; tipo_cuenta: string; monto: number }>
      general: Array<{ cuenta_codigo: string; cuenta_nombre: string; tipo_cuenta: string; saldo: number }>
    }
  }
}

function query(filtros: FiltrosReporteGlobal): string {
  const parametros = new URLSearchParams()
  parametros.set('secciones', filtros.secciones.join(','))
  if (filtros.desde) parametros.set('desde', filtros.desde)
  if (filtros.hasta) parametros.set('hasta', filtros.hasta)
  return parametros.toString()
}

export function obtenerReporteGlobal(token: string, filtros: FiltrosReporteGlobal): Promise<ReporteGlobal> {
  return apiRequest<ReporteGlobal>(`/reportes/global?${query(filtros)}`, { token })
}

export function descargarReporteGlobalPdf(token: string, filtros: FiltrosReporteGlobal): Promise<void> {
  return apiDescarga(token, `/reportes/global/pdf?${query(filtros)}`, 'reporte_global_visualgas.pdf')
}
