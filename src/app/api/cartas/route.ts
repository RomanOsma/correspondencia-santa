import { NextResponse } from 'next/server';
import { listarCartas, obtenerCarta } from '@/lib/cartas-store';

// Leer la base de datos en cada petición, nunca en tiempo de compilación
export const dynamic = 'force-dynamic';

/**
 * GET /api/cartas — lista las últimas cartas guardadas (Clase 3).
 *
 * Seguridad: si ADMIN_TOKEN está configurado, exige ese token en la cabecera
 * `x-admin-token` o `Authorization: Bearer <token>`. En producción sin token
 * configurado devuelve 401 (no exponer datos de menores). En desarrollo
 * (`npm run dev`) permite listar sin token para poder probar.
 */
export async function GET(req: Request) {
  const tokenEnv = process.env.ADMIN_TOKEN;
  const tokenRecibido =
    req.headers.get('x-admin-token') ||
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');

  if (tokenEnv) {
    if (tokenRecibido !== tokenEnv) {
      return NextResponse.json(
        { success: false, error: 'No autorizado. Falta o sobra el token de administrador.' },
        { status: 401 },
      );
    }
  } else if (process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { success: false, error: 'ADMIN_TOKEN no configurado en el servidor.' },
      { status: 401 },
    );
  }

  try {
    const params = new URL(req.url).searchParams;

    // ?id=... devuelve una sola carta (lectura puntual en la BD)
    const id = params.get('id');
    if (id) {
      const carta = await obtenerCarta(id);
      if (!carta) {
        return NextResponse.json(
          { success: false, error: 'No existe ninguna carta con ese ID.' },
          { status: 404 },
        );
      }
      return NextResponse.json({ success: true, carta });
    }

    const limite = Math.min(Number(params.get('limite')) || 50, 200);
    const cartas = await listarCartas(limite);
    return NextResponse.json({ success: true, total: cartas.length, cartas });
  } catch (error) {
    console.error('Error listando cartas:', error);
    return NextResponse.json(
      { success: false, error: 'No se pudieron leer las cartas guardadas.' },
      { status: 500 },
    );
  }
}
