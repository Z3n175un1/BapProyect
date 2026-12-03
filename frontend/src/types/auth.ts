/** Tipos del flujo de autenticaciÃ³n con la API (FASE C). */

export interface EmpresaSesion {
  id: number
  razon_social: string | null
}

export type RolVisual = 'admin' | 'supervisor' | 'contador' | 'auxiliar'

/** Usuario tal como lo consume la app; `role` es derivado (ver authApi). */
export interface UsuarioSesion {
  id: number
  name: string
  email: string
  /** CÃ³digos de roles del backend (ADMINISTRADOR, CONTADOR, â€¦). */
  roles: string[]
  role: RolVisual
  empresas: EmpresaSesion[]
  /** Cuentas nuevas: deben cambiar la contraseÃ±a temporal antes de continuar. */
  requiereCambioContrasena?: boolean
  /** Cuenta nueva con fila de seguridad pero TOTP sin activar (2FA pendiente). */
  totpPendiente?: boolean
  /** El segundo factor ya quedÃ³ activado. */
  totpConfigurado?: boolean
  /** Empresa seÃ±alada como principal (0 = sin asignaciÃ³n aÃºn). */
  empresaPrincipalId?: number
}

/** Â¿El usuario aÃºn debe completar la seguridad de su cuenta nueva? */
export function seguridadPendiente(usuario: UsuarioSesion): boolean {
  return usuario.requiereCambioContrasena === true || usuario.totpPendiente === true
}

/** Respuesta de sesiÃ³n completa (login directo, 2FA o /auth/me). */
export interface SesionPayload {
  status: 'OK'
  token: string
  inactividad_minutos: number
  usuario: UsuarioSesion
  /** Slugs de mÃ³dulos autorizados (dash, p. ej. 'usuarios-activos'). */
  modulos: string[]
}

/** El usuario tiene TOTP activo: falta el segundo factor. */
export interface TotpChallengePayload {
  status: 'TOTP_REQUERIDO'
  desafio: string
  expiracion_minutos: number
}

export type ResultadoInicioSesion = SesionPayload | TotpChallengePayload

/** Contratos crudos del backend (tal cual en AuthController::contextoSesion). */
export interface DtoSesion {
  status: 'OK'
  token: string
  inactividad_minutos: number
  usuario: {
    id: number
    name: string
    email: string
    roles: string[]
    empresas: EmpresaSesion[]
    requiere_cambio_contrasena: boolean
    totp_pendiente: boolean
    totp_configurado: boolean
    empresa_principal: number
  }
  modulos: string[]
}

export interface DtoDesafioTotp {
  status: 'TOTP_REQUERIDO'
  desafio: string
  expiracion_minutos: number
}

export interface RestablecerEntrada {
  correo: string
  token: string
  respuesta_secreta: string
  contrasena: string
  contrasena_confirmation: string
}
