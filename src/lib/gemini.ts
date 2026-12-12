import { SANTA_SYSTEM_PROMPT, buildCartaPrompt, type CartaParaPrompt } from './santa-prompt';
import {
  crearMetricas,
  instruccionExtension,
  maxOutputTokensSanta,
  timeoutGeminiMs,
  type MetricasGasto,
} from './gasto';

/**
 * Llamada a Gemini (REST, sin dependencias extra).
 *
 * Si no hay GEMINI_API_KEY configurada devuelve null y la API usa la
 * plantilla clasica de respaldo, asi la web funciona igual en local.
 * Variables (opcionales):
 *   GEMINI_API_KEY          clave de AI Studio (https://aistudio.google.com/apikey)
 *   GEMINI_MODEL            modelo a usar (defecto en esta rama experimental:
 *                           gemini-3.1-pro-preview, sin capa gratuita)
 *   GEMINI_MAX_OUTPUT_TOKENS tope de salida (defecto 1500 en esta rama)
 *   GEMINI_TIMEOUT_MS       timeout de la llamada (defecto 120000)
 *
 * Devuelve tambien las metricas de gasto (tokens reales de usageMetadata)
 * para el medidor del experimento de credito. Ver src/lib/gasto.ts.
 */
export async function generarRespuestaConGemini(
  carta: CartaParaPrompt,
): Promise<{ texto: string; metricas: MetricasGasto } | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const modelo = process.env.GEMINI_MODEL || 'gemini-3.1-pro-preview';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SANTA_SYSTEM_PROMPT }] },
        contents: [
          { role: 'user', parts: [{ text: buildCartaPrompt(carta) + instruccionExtension() }] },
        ],
        generationConfig: {
          temperature: 0.9,
          maxOutputTokens: maxOutputTokensSanta(),
        },
      }),
      // Los modelos Pro razonando pueden tardar mas de 20 s: margen amplio.
      // Cloud Run admite peticiones de hasta 300 s, no hay problema.
      signal: AbortSignal.timeout(timeoutGeminiMs()),
    });

    if (!res.ok) {
      console.error(`Gemini respondió HTTP ${res.status}`);
      return null;
    }

    const data = await res.json();
    const texto: string | undefined =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text ?? '')
        .join('')
        .trim();

    if (!texto || texto.length <= 20) return null;

    return { texto, metricas: crearMetricas(modelo, 'gemini-api', data?.usageMetadata) };
  } catch (error) {
    console.error('Error llamando a Gemini, se usará la plantilla:', error);
    return null;
  }
}
