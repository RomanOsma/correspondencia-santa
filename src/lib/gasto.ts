/**
 * Medidor de gasto del experimento de credito (rama experimento/gasto-pro).
 *
 * La API de Gemini devuelve en usageMetadata los tokens reales de cada
 * respuesta (entrada, salida y pensamiento). Aqui los convertimos en una
 * estimacion de coste con la tabla de precios oficial de pago por debajo.
 * OJO: es una ESTIMACION para medir en directo; la factura buena es la de
 * Google Cloud Console (Facturacion), que ademas tarda horas en reflejarse.
 *
 * Precios USD por 1M de tokens (tier estandar, dic-2026):
 *  - gemini-3.1-pro-preview: entrada 2.00, salida (incl. pensamiento) 12.00
 *  - gemini-3.8-flash:       entrada 0.75, salida (incl. pensamiento) 3.75
 *  - gemini-3.5-flash-lite:  entrada 0.30, salida 2.50
 * Fuente: https://aistudio.google.com/docs/pricing
 */
export interface MetricasGasto {
  modeloUsado?: string;
  via?: 'gemini-api' | 'vertex';
  tokensEntrada?: number;
  tokensSalida?: number;
  tokensPensamiento?: number;
  tokensTotales?: number;
  costeEstimadoUsd?: number;
}

interface PrecioModelo {
  entrada: number;
  salida: number;
}

const PRECIOS_EXACTOS: Record<string, PrecioModelo> = {
  'gemini-3.1-pro-preview': { entrada: 2.0, salida: 12.0 },
  'gemini-3.8-flash': { entrada: 0.75, salida: 3.75 },
  'gemini-3.6-flash': { entrada: 0.75, salida: 3.75 },
  'gemini-3.5-flash-lite': { entrada: 0.3, salida: 2.5 },
  'gemini-3.1-flash-lite': { entrada: 0.25, salida: 1.5 },
  'gemini-2.5-flash-lite': { entrada: 0.1, salida: 0.4 },
};

export function precioModelo(modelo: string): PrecioModelo {
  const exacto = PRECIOS_EXACTOS[modelo];
  if (exacto) return exacto;
  // Aproximaciones razonables para variantes no listadas.
  if (modelo.includes('lite')) return { entrada: 0.3, salida: 2.5 };
  if (modelo.includes('pro')) return { entrada: 2.0, salida: 12.0 };
  return { entrada: 0.75, salida: 3.75 }; // familia Flash por defecto
}

export function estimarCosteUsd(
  modelo: string,
  tokensEntrada: number,
  tokensSalida: number,
  tokensPensamiento: number,
): number {
  const precio = precioModelo(modelo);
  const coste =
    (tokensEntrada / 1_000_000) * precio.entrada +
    ((tokensSalida + tokensPensamiento) / 1_000_000) * precio.salida;
  return Math.round(coste * 1_000_000) / 1_000_000;
}

export function crearMetricas(
  modelo: string,
  via: MetricasGasto['via'],
  uso?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
    totalTokenCount?: number;
  } | null,
): MetricasGasto {
  const tokensEntrada = uso?.promptTokenCount ?? 0;
  const tokensSalida = uso?.candidatesTokenCount ?? 0;
  const tokensPensamiento = uso?.thoughtsTokenCount ?? 0;
  return {
    modeloUsado: modelo,
    via,
    tokensEntrada,
    tokensSalida,
    tokensPensamiento,
    tokensTotales:
      uso?.totalTokenCount ?? tokensEntrada + tokensSalida + tokensPensamiento,
    costeEstimadoUsd: estimarCosteUsd(
      modelo,
      tokensEntrada,
      tokensSalida,
      tokensPensamiento,
    ),
  };
}

/**
 * Tope de tokens de salida por respuesta. En la rama estable era 500;
 * en este experimento la respuesta larga es parte del gasto a medir.
 * Variable: GEMINI_MAX_OUTPUT_TOKENS (defecto 1500, maximo 8192).
 */
export function maxOutputTokensSanta(): number {
  const n = Number.parseInt(process.env.GEMINI_MAX_OUTPUT_TOKENS ?? '', 10);
  if (Number.isFinite(n) && n >= 100) return Math.min(n, 8192);
  return 1500;
}

/**
 * Instruccion opcional de respuesta larga (experimento de gasto).
 * Variable: SANTA_RESPUESTA_LARGA=1. Sin ella, la carta es la normal.
 * Con ella se pide una carta extensa (900-1100 palabras) para que la
 * salida, que es lo caro en un modelo Pro, sea realmente larga.
 */
export function instruccionExtension(): string {
  if (process.env.SANTA_RESPUESTA_LARGA !== '1') return '';
  return (
    '\n\nModo experimento: escribe una respuesta muy extensa y detallada, ' +
    'de unas 900 a 1100 palabras, incluyendo la despedida de Santa. ' +
    'Desarrolla cada deseo y cada palabra del niño con cariño, recuerdos ' +
    'del Polo Norte y consejos, sin repetir frases.'
  );
}

/** Margen para modelos Pro razonando. Variable: GEMINI_TIMEOUT_MS. */
export function timeoutGeminiMs(): number {
  const n = Number.parseInt(process.env.GEMINI_TIMEOUT_MS ?? '', 10);
  if (Number.isFinite(n) && n >= 10_000) return Math.min(n, 280_000);
  return 120_000;
}
