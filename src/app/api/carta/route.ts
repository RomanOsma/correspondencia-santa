import { NextResponse } from 'next/server';
import { generarRespuesta } from '@/lib/santa';
import { guardarCarta } from '@/lib/cartas-store';

export interface CartaRequestData {
  nombre: string;
  edad?: string | number;
  ciudad?: string;
  comportamiento?: string;
  deseos: string;
  mensaje?: string;
}

const DUENDES = [
  'Duende Capuchino 🧝‍♂️',
  'Duende Cascabel 🔔',
  'Duendecilla Copito de Nieve ❄️',
  'Duende Bastón de Caramelo 🍬',
  'Duendecilla Estrellita 🌟',
];

const RENOS = [
  'Rudolph con su nariz brillante 🔴',
  'Dasher y Dancer practicando el despegue 🦌',
  'Prancer y Vixen ajustando los cascabeles 🔔',
  'Comet y Cupid organizando los regalos 🎁',
  'Donner y Blitzen reponiendo fuerzas con galletas 🍪',
];

const LIMITE = { nombre: 80, ciudad: 80, deseos: 500, mensaje: 500 };

function recortar(valor: unknown, max: number): string {
  return typeof valor === 'string' ? valor.trim().slice(0, max) : '';
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as CartaRequestData;

    const nombre = recortar(body.nombre, LIMITE.nombre);
    const deseos = recortar(body.deseos, LIMITE.deseos);

    if (!nombre) {
      return NextResponse.json(
        { success: false, error: 'El nombre es obligatorio para enviar la carta a Santa.' },
        { status: 400 },
      );
    }
    if (!deseos) {
      return NextResponse.json(
        { success: false, error: 'Por favor, dinos qué te gustaría recibir o desear en esta Navidad.' },
        { status: 400 },
      );
    }

    const carta: CartaRequestData = {
      nombre,
      edad: body.edad,
      ciudad: recortar(body.ciudad, LIMITE.ciudad) || undefined,
      comportamiento: body.comportamiento,
      deseos,
      mensaje: recortar(body.mensaje, LIMITE.mensaje) || undefined,
    };

    const duendeAsignado = DUENDES[Math.floor(Math.random() * DUENDES.length)];
    const estadoRenos = RENOS[Math.floor(Math.random() * RENOS.length)];

    // Clase 2: Santa responde con Gemini (clave API o Vertex AI) y, si no
    // es posible, con la plantilla clásica. Ver src/lib/santa.ts
    const {
      texto: respuestaSanta,
      fuente,
      metricas,
    } = await generarRespuesta(carta, duendeAsignado, estadoRenos);

    // Clase 3: guarda la carta en la base de datos (Firestore o fichero local).
    let registro = null;
    try {
      registro = await guardarCarta({
        nombre: carta.nombre,
        edad: carta.edad,
        ciudad: carta.ciudad,
        comportamiento: carta.comportamiento,
        deseos: carta.deseos,
        mensaje: carta.mensaje,
        respuestaSanta,
        fuente,
        modeloUsado: metricas?.modeloUsado,
        viaIa: metricas?.via,
        tokensEntrada: metricas?.tokensEntrada,
        tokensSalida: metricas?.tokensSalida,
        tokensPensamiento: metricas?.tokensPensamiento,
        tokensTotales: metricas?.tokensTotales,
        costeEstimadoUsd: metricas?.costeEstimadoUsd,
      });
    } catch (error) {
      // La carta se responde igual aunque el guardado falle (p. ej. sin credenciales).
      console.error('No se pudo guardar la carta:', error);
    }

    const cleanEdad = carta.edad ? `de ${carta.edad} años` : '';

    return NextResponse.json({
      success: true,
      respuestaSanta,
      fuente,
      // Medidor de gasto (solo contadores): util para scripts/probar-gasto.mjs
      metricas: metricas ?? null,
      idCarta: registro?.id ?? null,
      guardadoEn: registro?.guardadoEn ?? null,
      detalles: {
        listaOficial: 'Aprobado en la Lista de Niños Buenos 📜✨',
        duendeAsignado,
        estadoRenos,
        selloDigital: 'POLO_NORTE_SEAL_AUTHENTIC_2026',
        destinatario: `${carta.nombre} ${cleanEdad}`,
        ubicacion: carta.ciudad || 'tu bonita ciudad',
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error procesando carta a Santa:', error);
    return NextResponse.json(
      { success: false, error: 'Hubo un inconveniente en la línea mágica del Polo Norte. Por favor, reintenta enviar tu carta.' },
      { status: 500 },
    );
  }
}
