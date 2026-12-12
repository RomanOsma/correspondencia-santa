import type { MediaItem } from './multimedia';

/**
 * Envio por correo de la version extendida via SendGrid (API REST, sin SDK).
 *
 * Requiere dos variables de entorno (nunca en el codigo):
 *   SENDGRID_API_KEY  clave de SendGrid (permiso Mail Send basta)
 *   SENDGRID_FROM     remitente verificado en SendGrid (dominio o single sender)
 *
 * Si no estan configuradas, no envia nada y devuelve el motivo: la version
 * extendida se sigue mostrando en pantalla. Para activarlo en Cloud Run:
 * crear el secreto sendgrid-api-key en Secret Manager y desplegar con
 * --set-secrets SENDGRID_API_KEY=sendgrid-api-key:latest mas la variable
 * SENDGRID_FROM con el remitente verificado.
 */
export interface ResultadoCorreo {
  enviado: boolean;
  motivo?: string;
}

export async function enviarCorreoExtendido(opciones: {
  para: string;
  nombre: string;
  respuestaTexto: string;
  imagen: MediaItem | null;
  audio: MediaItem | null;
}): Promise<ResultadoCorreo> {
  const apiKey = process.env.SENDGRID_API_KEY;
  const remitente = process.env.SENDGRID_FROM;
  if (!apiKey || !remitente) {
    return { enviado: false, motivo: 'proveedor de correo no configurado' };
  }
  try {
    const adjuntos: Array<{
      filename: string;
      type: string;
      content: string;
      disposition: string;
    }> = [];
    if (opciones.imagen) {
      adjuntos.push({
        filename: 'carta-ilustrada.jpg',
        type: opciones.imagen.mimeType,
        content: opciones.imagen.datosBase64,
        disposition: 'attachment',
      });
    }
    if (opciones.audio) {
      adjuntos.push({
        filename: 'carta-en-audio.wav',
        type: opciones.audio.mimeType,
        content: opciones.audio.datosBase64,
        disposition: 'attachment',
      });
    }
    const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: opciones.para }] }],
        from: { email: remitente },
        subject: 'Tu carta de Santa (version extendida)',
        content: [
          {
            type: 'text/plain',
            value:
              `Hola ${opciones.nombre}:\n\n` +
              'Te enviamos la version extendida de la carta de Santa, con la ' +
              'ilustracion del regalo y el audio de la lectura adjuntos.\n\n' +
              `${opciones.respuestaTexto}\n\nCon carino, el Taller de Santa`,
          },
        ],
        ...(adjuntos.length > 0 ? { attachments: adjuntos } : {}),
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (res.status === 202) return { enviado: true };
    // Diagnostico en logs (sin claves): el detalle de SendGrid suele decir
    // si el remitente no esta verificado o si falta algun permiso.
    const detalle = (await res.text().catch(() => '')).slice(0, 300);
    console.error(`SendGrid respondio HTTP ${res.status}: ${detalle}`);
    return { enviado: false, motivo: `proveedor de correo respondio HTTP ${res.status}` };
  } catch (error) {
    console.error('No se pudo enviar el correo extendido:', error);
    return { enviado: false, motivo: 'error de red al enviar el correo' };
  }
}
