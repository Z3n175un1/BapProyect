import type { RolVisual } from '../types/auth'

/**
 * Estética por rol: cada rol tiñe el panel (sidebar, barra superior y fondo)
 * para reforzar la identidad visual sin cambiar la estructura del layout.
 * Los valores son colores concretos para poder usarse en estilos inline.
 */
export interface TemaRol {
  etiqueta: string
  descripcion: string
  /** Degradado del sidebar (CSS background). */
  sidebar: string
  /** Degradado de acentos (chips, barras, botones). */
  gradiente: string
  acento: string
  acentoSuave: string
  /** Fondo general del área de contenido. */
  fondo: string
}

const TEMAS: Record<RolVisual, TemaRol> = {
  admin: {
    etiqueta: 'Administrador',
    descripcion: 'Control total de la plataforma y sus empresas.',
    sidebar: 'linear-gradient(165deg, #08182e 0%, #0f2c4d 60%, #123a63 100%)',
    gradiente: 'linear-gradient(135deg, #f5b301 0%, #fbbf24 100%)',
    acento: '#f5b301',
    acentoSuave: '#fde68a',
    fondo: 'radial-gradient(1100px 520px at 100% -10%, rgba(245,179,1,0.10), transparent 60%), #f3f5f9',
  },
  supervisor: {
    etiqueta: 'Supervisor',
    descripcion: 'Supervisión de operaciones y resultados de la empresa.',
    sidebar: 'linear-gradient(165deg, #062a24 0%, #0a4238 60%, #0f5c4a 100%)',
    gradiente: 'linear-gradient(135deg, #10b981 0%, #34d399 100%)',
    acento: '#34d399',
    acentoSuave: '#a7f3d0',
    fondo: 'radial-gradient(1100px 520px at 100% -10%, rgba(16,185,129,0.12), transparent 60%), #f1f7f5',
  },
  contador: {
    etiqueta: 'Contador',
    descripcion: 'Contabilidad, comprobantes y resultados financieros.',
    sidebar: 'linear-gradient(165deg, #082f49 0%, #0c4a6e 60%, #075985 100%)',
    gradiente: 'linear-gradient(135deg, #0ea5e9 0%, #38bdf8 100%)',
    acento: '#38bdf8',
    acentoSuave: '#bae6fd',
    fondo: 'radial-gradient(1100px 520px at 100% -10%, rgba(14,165,233,0.12), transparent 60%), #f1f6fa',
  },
  auxiliar: {
    etiqueta: 'Auxiliar',
    descripcion: 'Apoyo comercial y de caja del día a día.',
    sidebar: 'linear-gradient(165deg, #24104f 0%, #3b1a78 60%, #4c1d95 100%)',
    gradiente: 'linear-gradient(135deg, #8b5cf6 0%, #c4b5fd 100%)',
    acento: '#c4b5fd',
    acentoSuave: '#ede9fe',
    fondo: 'radial-gradient(1100px 520px at 100% -10%, rgba(139,92,246,0.12), transparent 60%), #f4f2fb',
  },
}

export function temaDeRol(rol?: RolVisual): TemaRol {
  return TEMAS[rol ?? 'admin'] ?? TEMAS.admin
}
