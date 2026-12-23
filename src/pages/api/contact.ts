// src/pages/api/contact.ts
import { Resend } from 'resend';

// Astro necesita esto para permitir endpoints dinámicos
export const prerender = false;

const TO_EMAIL = 'camilolavado.it@gmail.com';
// Remitente de pruebas de Resend: solo entrega al correo dueño de la cuenta.
const DEFAULT_FROM_EMAIL = 'onboarding@resend.dev';

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export async function POST({ request }: { request: Request }) {
  let data: any;
  try {
    data = await request.json();
  } catch {
    return json({ error: 'Datos inválidos' }, 400);
  }

  const { name, email, message } = data ?? {};

  // Validación básica del servidor
  if (
    typeof name !== 'string' ||
    typeof email !== 'string' ||
    typeof message !== 'string' ||
    name.trim().length < 2 ||
    message.trim().length < 10 ||
    !/^[^\s@<>]+@[^\s@<>]+\.[A-Za-z]{2,}$/.test(email)
  ) {
    return json({ error: 'Datos inválidos' }, 400);
  }

  // process.env en Vercel; import.meta.env para el .env local
  const apiKey = process.env.RESEND_API_KEY ?? import.meta.env.RESEND_API_KEY;
  const from =
    process.env.CONTACT_FROM_EMAIL ??
    import.meta.env.CONTACT_FROM_EMAIL ??
    DEFAULT_FROM_EMAIL;

  if (!apiKey) {
    console.error('Falta la variable de entorno RESEND_API_KEY');
    return json({ error: 'Ocurrió un error al enviar.' }, 500);
  }

  try {
    // Resend no lanza excepción cuando rechaza un envío: devuelve `error`
    const { error } = await new Resend(apiKey).emails.send({
      from,
      to: TO_EMAIL,
      replyTo: email,
      subject: `Nuevo mensaje de ${name.replace(/[\r\n]+/g, ' ')}`,
      html: `
        <p><strong>Nombre:</strong> ${escapeHtml(name)}</p>
        <p><strong>Correo:</strong> ${escapeHtml(email)}</p>
        <p><strong>Mensaje:</strong><br>${escapeHtml(message).replace(/\n/g, '<br>')}</p>
      `,
    });

    if (error) {
      console.error('Resend rechazó el envío:', error);
      return json({ error: 'No se pudo enviar el mensaje.' }, 502);
    }

    return json({ ok: true }, 200);
  } catch (error) {
    console.error('Error en envío de email:', error);
    return json({ error: 'Ocurrió un error al enviar.' }, 500);
  }
}
