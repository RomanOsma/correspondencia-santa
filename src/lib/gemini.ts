import { SANTA_SYSTEM_PROMPT, buildCartaPrompt, type CartaParaPrompt } from './santa-prompt';

/**
 * Llamada a Gemini (REST, sin dependencias extra).
 *
 * Si no hay GEMINI_API_KEY configurada devuelve null y la API usa la
 * plantilla clasica de respaldo, asi la web funciona igual en local.
 * Variables (opcionales):
 *   GEMINI_API_KEY  clave de AI Studio (https://aistudio.google.com/apikey)
 *   GEMINI_MODEL    modelo a usar (por defecto: gemini-2.5-flash)
 *
 * Devuelve solo el texto de la respuesta.
 */
export async function generarRespuestaConGemini(
  carta: CartaParaPrompt,
): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const modelo = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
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
        contents: [{ role: 'user', parts: [{ text: buildCartaPrompt(carta) }] }],
        generationConfig: {
          temperature: 0.9,
          maxOutputTokens: 500,
        },
      }),
      // Los modelos Flash razonando pueden tardar >20 s: margen amplio.
      // Cloud Run admite peticiones de hasta 300 s, no hay problema.
      signal: AbortSignal.timeout(55_000),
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

    return texto;
  } catch (error) {
    console.error('Error llamando a Gemini, se usará la plantilla:', error);
    return null;
  }
}