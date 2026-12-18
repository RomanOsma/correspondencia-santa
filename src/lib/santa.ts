import { generarRespuestaConGemini } from './gemini';
import {
  crearMetricas,
  instruccionExtension,
  maxOutputTokensSanta,
  type MetricasGasto,
} from './gasto';
import { SANTA_SYSTEM_PROMPT, buildCartaPrompt, type CartaParaPrompt } from './santa-prompt';

/**
 * generarRespuesta: el corazón de Santa (guía del Día 4).
 *
 * Orden de intentos (adelanto de IA de la guía):
 *  1. Gemini con clave API (modo sencillo, src/lib/gemini.ts)
 *  2. Gemini en Vertex AI sin claves: SDK oficial @google/genai con ADC
 *     (en Cloud Run la cuenta de servicio aporta las credenciales).
 *     Variables: GOOGLE_CLOUD_PROJECT, GOOGLE_CLOUD_LOCATION (def. global),
 *     GEMINI_MODEL (def. gemini-4-hydrogen en Vertex, como en la guía).
 *  3. Plantilla clásica de respaldo: la web nunca se queda sin responder.
 */
export interface RespuestaSanta {
  texto: string;
  fuente: 'gemini' | 'plantilla';
  /** Medidor de gasto del experimento (tokens reales y coste estimado). */
  metricas?: MetricasGasto;
}

export function generarRespuestaPlantilla(
  carta: CartaParaPrompt,
  duendeAsignado: string,
  estadoRenos: string,
): string {
  const cleanNombre = carta.nombre.trim();
  const cleanCiudad = carta.ciudad?.trim() ? carta.ciudad.trim() : 'tu bonita ciudad';
  const cleanComportamiento = carta.comportamiento || 'Excelente';

  let elogioComportamiento = '';
  if (
    cleanComportamiento.toLowerCase().includes('excelente') ||
    cleanComportamiento.toLowerCase().includes('muy bueno')
  ) {
    elogioComportamiento = `He estado revisando mi Gran Libro de los Niños Buenos junto a la Sra. Claus, y tu nombre resalta con letras de dorado brillante. ¡Nos alegra muchísimo saber lo bien que te has portado este año!`;
  } else if (
    cleanComportamiento.toLowerCase().includes('proceso') ||
    cleanComportamiento.toLowerCase().includes('regular')
  ) {
    elogioComportamiento = `Veo que has hecho un gran esfuerzo por mejorar día a día, y eso para mí vale más que mil montañas de nieve. El verdadero espíritu navideño está en intentar ser mejor cada jornada.`;
  } else {
    elogioComportamiento = `En el Polo Norte valoramos de todo corazón tu honestidad y tu deseo de compartir alegría con los tuyos.`;
  }

  return `¡Ho, ho, ho! ¡Mi querido/a ${cleanNombre}! 🎅✨

¡Qué alegría tan inmensa me dio recibir tu carta directamente desde ${cleanCiudad}! Aquí en el Polo Norte estamos en pleno ajetreo navideño. La chimenea del taller está encendida, el olor a galletas recién horneadas llena cada rincón, y los duendes trabajan cantando villancicos.

${elogioComportamiento}

Leí con muchísima atención tus deseos: "${carta.deseos.trim()}". ${
    carta.mensaje?.trim()
      ? `También leí tus palabras especiales: "${carta.mensaje.trim()}". ¡Me han conmovido profundamente!`
      : 'Cada una de tus palabras llena de magia esta temporada.'
  }

${duendeAsignado} ya ha tomado nota en la lista oficial de embarque del trineo. ${estadoRenos}.

Sigue contagiando esa alegría a tu familia y amigos, escucha a tus seres queridos y recuerda que el regalo más valioso de la Navidad es el amor, la bondad y la paz que compartimos con quienes nos rodean.

Prepara una galletita y un vaso de leche caliente (o un poquito de zanahoria para los renos si puedes), ¡porque muy pronto surcaré los cielos hacia ${cleanCiudad}!

Con todo mi cariño y abrazos calurosos del Polo Norte,

🎅 Santa Claus
Taller Oficial del Polo Norte ❄️
Oficina de Correspondencia Mágica`;
}

/** Gemini en Vertex AI mediante el SDK oficial y ADC (sin API key). */
async function generarConVertexAI(
  carta: CartaParaPrompt,
): Promise<{ texto: string; metricas: MetricasGasto } | null> {
  const project =
    process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || undefined;
  if (!project) return null;

  const location = process.env.GOOGLE_CLOUD_LOCATION || 'global';
  const modelo = process.env.GEMINI_MODEL || 'gemini-3.1-pro-preview';

  try {
    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({ vertexai: true, project, location });
    const respuesta: any = await ai.models.generateContent({
      model: modelo,
      contents: buildCartaPrompt(carta) + instruccionExtension(),
      config: {
        systemInstruction: SANTA_SYSTEM_PROMPT,
        temperature: 0.9,
        maxOutputTokens: maxOutputTokensSanta(),
      },
    });
    const texto =
      typeof respuesta?.text === 'string'
        ? respuesta.text.trim()
        : (respuesta?.candidates?.[0]?.content?.parts ?? [])
            .map((p: any) => p?.text ?? '')
            .join('')
            .trim();
    if (texto.length <= 20) return null;
    return { texto, metricas: crearMetricas(modelo, 'vertex', respuesta?.usageMetadata) };
  } catch (error) {
    console.error('Vertex AI no disponible, se seguirá intentando el respaldo:', error);
    return null;
  }
}

export async function generarRespuesta(
  carta: CartaParaPrompt,
  duendeAsignado: string,
  estadoRenos: string,
): Promise<RespuestaSanta> {
  // Experimento de credito: con SANTA_USAR_VERTEX=1 se factura primero
  // contra el proyecto de Cloud Run (Vertex/ADC, cuenta temporal del
  // evento) y la API key queda como respaldo. Sin esa variable, el orden
  // clasico: primero API key (Gemini API), luego Vertex.
  const intentarVertexPrimero = process.env.SANTA_USAR_VERTEX === '1';

  const orden: Array<() => Promise<{ texto: string; metricas: MetricasGasto } | null>> =
    intentarVertexPrimero
      ? [() => generarConVertexAI(carta), () => generarRespuestaConGemini(carta)]
      : [() => generarRespuestaConGemini(carta), () => generarConVertexAI(carta)];

  for (const intentar of orden) {
    const respuesta = await intentar();
    if (respuesta) {
      return { texto: respuesta.texto, fuente: 'gemini', metricas: respuesta.metricas };
    }
  }

  return {
    texto: generarRespuestaPlantilla(carta, duendeAsignado, estadoRenos),
    fuente: 'plantilla',
  };
}
