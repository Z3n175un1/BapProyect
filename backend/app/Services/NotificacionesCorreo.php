<?php

namespace App\Services;

use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpClient\HttpClient;

/**
 * Envío de notificaciones por correo (FASE F).
 *
 * Orden de canales:
 *  1. Brevo (transaccional) si VISUALGAS_BREVO_API_KEY está en el .env.
 *  2. API HTTP genérica si VISUALGAS_MAIL_API_URL (y opcional token) están.
 *  3. Buzón en el log (modo de pruebas) cuando no hay proveedor: nunca
 *     bloquea el flujo.
 *
 * Las plantillas usan tablas (compatibles con Gmail/Outlook), el logo de
 * BAP servido por el backend (public/branding) y la paleta de la marca
 * (navy #0f172a + amarillo #eab308).
 */
class NotificacionesCorreo
{
    /** Colores de marca (mismo look del frontend). */
    private const NAVY = '#0f172a';
    private const NAVY_MEDIO = '#1e293b';
    private const AMARILLO = '#eab308';
    private const TEXTO = '#475569';
    private const SUAVE = '#f8fafc';
    private const BORDE = '#e2e8f0';

    public function enviar(string $para, string $asunto, string $cuerpoHtml): bool
    {
        /* 1. Brevo: https://developers.brevo.com/reference/sendtransactionalemail */
        $llaveBrevo = trim((string) env('VISUALGAS_BREVO_API_KEY'));

        if ($llaveBrevo !== '') {
            return $this->enviarBrevo($llaveBrevo, $para, $asunto, $cuerpoHtml);
        }

        /* 2. API HTTP genérica. */
        $url = trim((string) env('VISUALGAS_MAIL_API_URL'));

        if ($url === '') {
            /* Sin proveedor configurado: el modo log hace de buzón visible. */
            Log::info("[MAIL_LOG] para={$para} asunto={$asunto}\n{$cuerpoHtml}");

            return false;
        }

        try {
            $cliente = HttpClient::create();
            $respuesta = $cliente->request('POST', $url, [
                'headers' => [
                    'Accept' => 'application/json',
                    'Content-Type' => 'application/json',
                ],
                'json' => [
                    'to' => $para,
                    'subject' => $asunto,
                    'html' => $cuerpoHtml,
                    'from' => (string) env('VISUALGAS_MAIL_REMITENTE', 'adrian.molina0801@gmail.com'),
                ],
            ]);

            $codigo = $respuesta->getStatusCode();

            if ($codigo >= 200 && $codigo < 300) {
                return true;
            }

            Log::warning("[MAIL_API] respuesta HTTP {$codigo} al enviar correo a {$para}.");

            return false;
        } catch (\Throwable $e) {
            Log::error('[MAIL_API] fallo de envío: '.$e->getMessage());

            return false;
        }
    }

    /** Canal 1: transaccionales de Brevo con su API v3. */
    private function enviarBrevo(string $llave, string $para, string $asunto, string $cuerpoHtml): bool
    {
        $remitente = (string) env('VISUALGAS_MAIL_REMITENTE', 'adrian.molina0801@gmail.com');

        try {
            $cliente = HttpClient::create();
            $respuesta = $cliente->request('POST', 'https://api.brevo.com/v3/smtp/email', [
                'headers' => [
                    'accept' => 'application/json',
                    'content-type' => 'application/json',
                    'api-key' => $llave,
                ],
                'json' => [
                    'sender' => [
                        'name' => (string) env('VISUALGAS_MAIL_REMITENTE_NOMBRE', 'VisualGas BAP SRL'),
                        'email' => $remitente,
                    ],
                    'to' => [['email' => $para]],
                    'subject' => $asunto,
                    'htmlContent' => $cuerpoHtml,
                ],
            ]);

            $codigo = $respuesta->getStatusCode();

            if ($codigo >= 200 && $codigo < 300) {
                Log::info("[MAIL_BREVO] enviado a {$para}: {$asunto}");

                return true;
            }

            Log::warning("[MAIL_BREVO] respuesta HTTP {$codigo} al enviar a {$para}: ".$respuesta->getContent(false));

            return false;
        } catch (\Throwable $e) {
            Log::error('[MAIL_BREVO] fallo de envío: '.$e->getMessage());

            return false;
        }
    }

    /* ===================================================================== */
    /* Plantillas                                                            */
    /* ===================================================================== */

    /** Plantilla de credenciales de cuenta nueva. */
    public function credencialesCuentaNueva(
        string $nombre,
        string $correo,
        string $contrasenaTemporal,
        array $codigosRespaldo,
        string $secretoBase32,
    ): void {
        /* Grilla 2×N de códigos (email-safe, con <table>). */
        $filas = '';
        $columnas = '';
        $contador = 0;
        foreach ($codigosRespaldo as $codigo) {
            $columnas .= '<td style="padding:5px 6px;">'
                .'<span style="display:inline-block;background:#f1f5f9;border:1px solid '.self::BORDE.';border-radius:8px;padding:6px 12px;font-family:Consolas,monospace;font-size:13px;color:'.self::NAVY.';letter-spacing:1px;">'.e($codigo).'</span>'
                .'</td>';
            $contador++;
            if ($contador % 2 === 0) {
                $filas .= '<tr>'.$columnas.'</tr>';
                $columnas = '';
            }
        }
        if ($columnas !== '') {
            $filas .= '<tr>'.$columnas.'</tr>';
        }

        $cuerpo = '
        <p style="margin:0 0 16px;font-size:15px;color:'.self::TEXTO.';">
          Hola <strong style="color:'.self::NAVY.';">'.e($nombre).'</strong>, tu cuenta de VisualGas ya está lista.
          Con estos datos realizas tu primer inicio de sesión:
        </p>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;">
          <tr>
            <td style="background:'.self::SUAVE.';border:1px solid '.self::BORDE.';border-radius:12px;padding:14px 18px;">
              <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:1.5px;color:#94a3b8;text-transform:uppercase;">Tu usuario</p>
              <p style="margin:4px 0 0;font-size:15px;font-weight:700;color:'.self::NAVY.';">'.e($correo).'</p>
            </td>
          </tr>
        </table>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;">
          <tr>
            <td style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:14px 18px;">
              <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:1.5px;color:#a16207;text-transform:uppercase;">Contraseña temporal</p>
              <p style="margin:6px 0 0;font-family:Consolas,monospace;font-size:16px;font-weight:700;color:#92400e;letter-spacing:1px;">'.e($contrasenaTemporal).'</p>
            </td>
          </tr>
        </table>

        <p style="margin:0 0 14px;font-size:14px;color:'.self::TEXTO.';">
          Al ingresar, la aplicación te pedirá <strong style="color:'.self::NAVY.';">cambiar la contraseña</strong> y
          <strong style="color:'.self::NAVY.';">configurar el segundo factor (2FA)</strong> con tu app autenticadora.
        </p>

        <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:1.5px;color:#94a3b8;text-transform:uppercase;">Códigos de respaldo 2FA (un solo uso)</p>
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px;">
          '.$filas.'
        </table>

        <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:1.5px;color:#94a3b8;text-transform:uppercase;">Secreto TOTP (configuración manual)</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="background:'.self::SUAVE.';border:1px solid '.self::BORDE.';border-radius:12px;padding:12px 18px;">
              <span style="font-family:Consolas,monospace;font-size:14px;color:'.self::NAVY.';word-break:break-all;">'.e($secretoBase32).'</span>
            </td>
          </tr>
        </table>';

        $this->enviar(
            $correo,
            'VisualGas · Tu cuenta fue creada',
            $this->plantilla('Bienvenido a VisualGas', 'Tu cuenta está lista para el primer uso', $cuerpo),
        );
    }

    /** Aviso de contraseña actualizada. */
    public function contrasenaActualizada(string $correo, string $nombre): void
    {
        $cuerpo = '
        <p style="margin:0 0 14px;font-size:15px;color:'.self::TEXTO.';">
          Hola <strong style="color:'.self::NAVY.';">'.e($nombre).'</strong>, tu contraseña fue
          <strong style="color:#059669;">actualizada correctamente</strong>.
        </p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:12px 18px;">
              <p style="margin:0;font-size:13px;color:#065f46;">
                Las demás sesiones activas de tu cuenta fueron cerradas por seguridad.
              </p>
            </td>
          </tr>
        </table>';

        $this->enviar(
            $correo,
            'VisualGas · Contraseña actualizada',
            $this->plantilla('Contraseña actualizada', 'Tu cuenta sigue protegida', $cuerpo),
        );
    }

    /** Correo de recuperación con botón y enlace de respaldo. */
    public function restablecimientoContrasena(string $correo, string $enlace, int $minutos): void
    {
        $cuerpo = '
        <p style="margin:0 0 16px;font-size:15px;color:'.self::TEXTO.';">
          Recibimos una solicitud para restablecer la contraseña de tu cuenta de VisualGas.
          Usa el botón para continuar (el enlace <strong style="color:'.self::NAVY.';">vence en '.(int) $minutos.' minutos</strong>):
        </p>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;">
          <tr>
            <td align="center">
              <a href="'.e($enlace).'" style="display:inline-block;background:'.self::AMARILLO.';color:'.self::NAVY.';font-size:15px;font-weight:700;text-decoration:none;padding:14px 36px;border-radius:12px;">
                Restablecer contraseña
              </a>
            </td>
          </tr>
        </table>

        <p style="margin:0 0 6px;font-size:12px;color:#94a3b8;">Si el botón no funciona, copia y pega este enlace en tu navegador:</p>
        <p style="margin:0 0 16px;font-size:12px;word-break:break-all;color:#64748b;">
          <a href="'.e($enlace).'" style="color:#64748b;">'.e($enlace).'</a>
        </p>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="background:'.self::SUAVE.';border:1px solid '.self::BORDE.';border-radius:12px;padding:12px 18px;">
              <p style="margin:0;font-size:13px;color:'.self::TEXTO.';">
                Si <strong>no solicitaste</strong> el cambio, ignora este mensaje; tu contraseña
                no será modificada.
              </p>
            </td>
          </tr>
        </table>';

        $this->enviar(
            $correo,
            'VisualGas · Restablecer contraseña',
            $this->plantilla('Restablecer tu contraseña', 'Solo toma un minuto', $cuerpo),
        );
    }

    /* ===================================================================== */
    /* Plantilla base de marca (tablas email-safe)                           */
    /* ===================================================================== */

    private function plantilla(string $titulo, string $subtitulo, string $cuerpoHtml): string
    {
        $logoUrl = rtrim((string) env('VISUALGAS_MAIL_ASSETS_URL', 'http://localhost:8000'), '/').'/branding/logo.new.png';

        return '<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>'.e($titulo).'</title></head>
<body style="margin:0;padding:0;background:#e9edf4;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e9edf4;">
    <tr>
      <td align="center" style="padding:28px 12px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 10px 30px rgba(15,23,42,0.12);">
          <!-- Cabecera de marca -->
          <tr>
            <td style="background:'.self::NAVY.';padding:26px 30px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <img src="'.e($logoUrl).'" alt="VisualGas · BAP SRL" width="150" style="display:block;border:0;height:auto;">
                  </td>
                </tr>
                <tr>
                  <td style="padding-top:16px;">
                    <p style="margin:0;font-size:10px;font-weight:700;letter-spacing:2px;color:'.self::AMARILLO.';text-transform:uppercase;">'.e($subtitulo).'</p>
                    <h1 style="margin:6px 0 0;font-family:Segoe UI,Arial,sans-serif;font-size:24px;font-weight:700;color:#ffffff;">'.e($titulo).'</h1>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Cuerpo -->
          <tr>
            <td style="padding:30px;font-family:Segoe UI,Arial,sans-serif;">
              '.$cuerpoHtml.'
            </td>
          </tr>
          <!-- Pie -->
          <tr>
            <td style="background:'.self::SUAVE.';border-top:1px solid '.self::BORDE.';padding:18px 30px;">
              <p style="margin:0;font-family:Segoe UI,Arial,sans-serif;font-size:11px;line-height:1.6;color:#94a3b8;">
                <strong style="color:'.self::NAVY_MEDIO.';">BAP SRL</strong> · VisualGas<br>
                Este mensaje es confidencial y solo para su destinatario. No responda a este correo.
              </p>
            </td>
          </tr>
        </table>
        <p style="margin:14px 0 0;font-family:Segoe UI,Arial,sans-serif;font-size:10px;color:#9aa7bd;">
          Enviado automáticamente por el sistema VisualGas · '.e(now()->timezone('America/La_Paz')->format('d/m/Y H:i')).'
        </p>
      </td>
    </tr>
  </table>
</body>
</html>';
    }
}
