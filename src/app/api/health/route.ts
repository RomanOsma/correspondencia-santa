import { NextResponse } from 'next/server';

// Leer las variables de entorno al arrancar, no al compilar
export const dynamic = 'force-dynamic';

/** GET /api/health — estado del Taller de Santa (útil tras desplegar). */
export async function GET() {
  return NextResponse.json({
    ok: true,
    servicio: 'La Correspondencia de Santa',
    geminiConfigurado: Boolean(process.env.GEMINI_API_KEY),
    persistencia:
      process.env.USE_FIRESTORE === '1' ||
      Boolean(process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT)
        ? 'firestore'
        : 'local',
    timestamp: new Date().toISOString(),
  });
}
