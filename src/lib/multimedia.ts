import type { CartaParaPrompt } from './santa-prompt';

/**
 * Version extendida (rama experimento/gasto-pro): imagen del regalo deseado
 * y audio de la respuesta de Santa, generados en Vertex AI con ADC.
 *
 * - Imagen: Imagen 4 en Vertex (~0,04 $/imagen). Variable IMAGEN_MODEL.
 * - Audio: Gemini TTS en Vertex (~0,50 $/M tokens de texto de entrada y
 *   ~10 $/M tokens de audio de salida). Variable TTS_MODEL / TTS_VOICE.
 *
 * Todo es degradable: si una pieza falla, la carta normal se devuelve igual.
 */

export interface MediaItem {
  mimeType: string;
  datosBase64: string;
}

export interface ResultadoMultimedia {
  imagen: MediaItem | null;
  audio: MediaItem | null;
  costeImagenUsd: number;
  costeAudioUsd: number;
  modeloImagen: string;
  modeloAudio: string;
}

function clienteVertex(ubicacion?: string) {
  const project =
    process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || undefined;
  if (!project) return null;
  const location = ubicacion || process.env.GOOGLE_CLOUD_LOCATION || 'global';
  return { project, location };
}

async function crearCliente(ubicacion?: string) {
  const datos = clienteVertex(ubicacion);
  if (!datos) return null;
  const { GoogleGenAI } = await import('@google/genai');
  return new GoogleGenAI({ vertexai: true, project: datos.project, location: datos.location });
}

/**
 * Coste estimado de la imagen segun los tokens de salida del modelo.
 * gemini-2.5-flash-image: tokens de imagen a 30 $/M (~1290 tokens/imagen
 * => ~0,039 $/imagen). Otros modelos de imagen caen en la misma escala.
 */
function costeImagenDesdeUso(modelo: string, tokensSalida: number): number {
  void modelo;
  const coste = (tokensSalida / 1_000_000) * 30;
  return Math.round(coste * 1_000_000) / 1_000_000;
}

/** Envuelve PCM 16-bit mono en cabecera WAV para poder reproducirlo en web. */
function envolverWavPcm16(datosBase64: string, sampleRate = 24000): string {
  const pcm = Buffer.from(datosBase64, 'base64');
  const cabecera = Buffer.alloc(44);
  cabecera.write('RIFF', 0);
  cabecera.writeUInt32LE(36 + pcm.length, 4);
  cabecera.write('WAVE', 8);
  cabecera.write('fmt ', 12);
  cabecera.writeUInt32LE(16, 16); // tamano del subchunk fmt
  cabecera.writeUInt16LE(1, 20); // PCM
  cabecera.writeUInt16LE(1, 22); // mono
  cabecera.writeUInt32LE(sampleRate, 24);
  cabecera.writeUInt32LE(sampleRate * 2, 28); // byte rate
  cabecera.writeUInt16LE(2, 32); // block align
  cabecera.writeUInt16LE(16, 34); // bits por muestra
  cabecera.write('data', 36);
  cabecera.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([cabecera, pcm]).toString('base64');
}

async function generarImagenRegalo(
  carta: CartaParaPrompt,
): Promise<{ imagen: MediaItem | null; costeUsd: number; modelo: string }> {
  // Los endpoints predict de Imagen se retiraron el 30-jun-2026 (404 en
  // global y en regiones). El camino vigente es generateContent con un
  // modelo Gemini de imagen, que si esta disponible en 'global'.
  const modelo = process.env.IMAGEN_MODEL || 'gemini-2.5-flash-image';
  const ai = await crearCliente();
  if (!ai) return { imagen: null, costeUsd: 0, modelo };
  const deseos = carta.deseos.trim().slice(0, 300);
  const respuesta: any = await ai.models.generateContent({
    model: modelo,
    contents:
      `Ilustración navideña cálida y mágica para una carta de Santa Claus: ` +
      `un taller acogedor del Polo Norte con renos y duendes preparando con ` +
      `cariño este regalo: ${deseos}. Ambiente de cuento, luz dorada, sin texto ni letras en la imagen.`,
    config: {
      responseModalities: ['IMAGE'],
      imageConfig: { aspectRatio: '4:3' },
    } as any,
  });
  const parte = (respuesta?.candidates?.[0]?.content?.parts ?? []).find(
    (p: any) => p?.inlineData?.data || p?.inline_data?.data,
  );
  const datos = parte?.inlineData?.data || parte?.inline_data?.data;
  if (!datos) return { imagen: null, costeUsd: 0, modelo };
  return {
    imagen: {
      mimeType: parte.inlineData.mimeType || parte.inline_data.mimeType || 'image/png',
      datosBase64: datos,
    },
    costeUsd: costeImagenDesdeUso(modelo, respuesta?.usageMetadata?.candidatesTokenCount ?? 1290),
    modelo,
  };
}

async function generarAudioCarta(
  texto: string,
): Promise<{ audio: MediaItem | null; costeUsd: number; modelo: string }> {
  const modelo = process.env.TTS_MODEL || 'gemini-2.5-flash-preview-tts';
  const voz = process.env.TTS_VOICE || 'Charon'; // voz masculina profunda
  const ai = await crearCliente();
  if (!ai) return { audio: null, costeUsd: 0, modelo };
  // Acotar el texto leido para no disparar el coste de audio (defecto:
  // carta completa habitual; variable TTS_MAX_CHARS para ajustarlo).
  const maxCharsEnv = Number.parseInt(process.env.TTS_MAX_CHARS ?? '', 10);
  const maxChars =
    Number.isFinite(maxCharsEnv) && maxCharsEnv >= 500
      ? Math.min(maxCharsEnv, 12000)
      : 6000;
  const textoLeido = texto.slice(0, maxChars);
  const respuesta: any = await ai.models.generateContent({
    model: modelo,
    contents:
      'Lee en voz alta, con tono calido y alegre de Santa Claus en espanol, ' +
      `esta carta:\n\n${textoLeido}`,
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        languageCode: 'es-ES',
        voiceConfig: { prebuiltVoiceConfig: { voiceName: voz } },
      },
    } as any,
  });
  const parte = (respuesta?.candidates?.[0]?.content?.parts ?? []).find(
    (p: any) => p?.inlineData?.data || p?.inline_data?.data,
  );
  const datos = parte?.inlineData?.data || parte?.inline_data?.data;
  const mime = parte?.inlineData?.mimeType || parte?.inline_data?.mimeType || '';
  if (!datos) return { audio: null, costeUsd: 0, modelo };
  const esWav = mime.includes('wav');
  const audio: MediaItem = esWav
    ? { mimeType: 'audio/wav', datosBase64: datos }
    : { mimeType: 'audio/wav', datosBase64: envolverWavPcm16(datos) };
  const uso = respuesta?.usageMetadata ?? {};
  const costeUsd =
    ((uso.promptTokenCount ?? 0) / 1_000_000) * 0.5 +
    ((uso.candidatesTokenCount ?? 0) / 1_000_000) * 10;
  return { audio, costeUsd: Math.round(costeUsd * 1_000_000) / 1_000_000, modelo };
}

/**
 * Genera imagen y audio en paralelo. Nunca lanza: si algo falla, esa pieza
 * vuelve null y la carta normal se entrega igual (degradacion elegante).
 */
export async function generarMultimedia(
  carta: CartaParaPrompt,
  respuestaTexto: string,
): Promise<ResultadoMultimedia> {
  const [img, aud] = await Promise.allSettled([
    generarImagenRegalo(carta),
    generarAudioCarta(respuestaTexto),
  ]);
  const imagenRes =
    img.status === 'fulfilled'
      ? img.value
      : { imagen: null, costeUsd: 0, modelo: process.env.IMAGEN_MODEL || 'gemini-2.5-flash-image' };
  const audioRes =
    aud.status === 'fulfilled'
      ? aud.value
      : { audio: null, costeUsd: 0, modelo: process.env.TTS_MODEL || 'gemini-2.5-flash-preview-tts' };
  if (img.status === 'rejected') console.error('Imagen extendida no disponible:', img.reason);
  if (aud.status === 'rejected') console.error('Audio extendido no disponible:', aud.reason);
  return {
    imagen: imagenRes.imagen,
    audio: audioRes.audio,
    costeImagenUsd: imagenRes.costeUsd,
    costeAudioUsd: audioRes.costeUsd,
    modeloImagen: imagenRes.modelo,
    modeloAudio: audioRes.modelo,
  };
}
