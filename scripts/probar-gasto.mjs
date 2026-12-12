#!/usr/bin/env node
/*
 * Prueba de gasto del experimento de credito (rama experimento/gasto-pro).
 *
 * Manda N cartas sinteticas a POST /api/carta, en tandas paralelas, y suma
 * los contadores que devuelve la API (tokens y coste estimado). Solo
 * imprime totales, nunca el contenido de las respuestas.
 *
 * OJO: cada carta con IA es una llamada real y puede costar dinero si el
 * destino es el despliegue en Google Cloud con el credito del evento.
 * Sirve justo para eso: extrapolar cuantas cartas equivalen a 5 USD.
 *
 * Uso:
 *   node scripts/probar-gasto.mjs --cartas=100 --paralelo=10 --url=https://TU-URL.run.app
 *   node scripts/probar-gasto.mjs --cartas=10 --paralelo=3 --extendida --url=https://TU-URL.run.app
 *   node scripts/probar-gasto.mjs --cartas=10 --paralelo=3 --extendida --email=TU@CORREO --url=https://TU-URL.run.app
 *   node scripts/probar-gasto.mjs --cartas=5 --paralelo=1 --local   (solo si
 *     quieres gastar a proposito la clave local de tu .env.local)
 * Variables: SANTA_URL. Sin --url ni SANTA_URL el script se niega a correr,
 * para que nunca dispare por accidente contra tu servidor local.
 */
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v];
  }),
);
const total = Math.max(1, Number.parseInt(args.cartas ?? '20', 10) || 20);
const paralelo = Math.max(1, Number.parseInt(args.paralelo ?? '5', 10) || 5);
const destinoExplicito = args.url ?? process.env.SANTA_URL;
if (!destinoExplicito && !args.local) {
  console.error('Falta destino: pasa --url=https://TU-URL.run.app (o SANTA_URL).');
  console.error('Para usar tu localhost a proposito, anade --local.');
  process.exit(2);
}
const base = (destinoExplicito ?? 'http://localhost:3000').replace(/\/$/, '');
const extendida = 'extendida' in args;
const email = args.email || null;

async function enviarCarta(i) {
  const respuesta = await fetch(`${base}/api/carta`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nombre: `PruebaGasto${i}`,
      edad: 8,
      ciudad: 'Caceres',
      comportamiento: 'Excelente',
      deseos: 'Un telescopio para ver las estrellas',
      mensaje: 'Carta sintetica de prueba para medir el gasto del experimento.',
      // Con --email se envia tambien la copia por correo (SendGrid);
      // sin el, la extendida se mide solo en pantalla, sin envio real.
      ...(extendida
        ? { versionExtendida: true, ...(email ? { emailContacto: email } : {}) }
        : {}),
    }),
    signal: AbortSignal.timeout(extendida ? 280_000 : 180_000),
  });
  const datos = await respuesta.json().catch(() => ({}));
  return { estado: respuesta.status, datos };
}

const inicio = Date.now();
let ok = 0;
let conGemini = 0;
let conPlantilla = 0;
let fallos = 0;
let tokensEntrada = 0;
let tokensSalida = 0;
let tokensPensamiento = 0;
let costeUsd = 0;
let viaVertex = 0;
let viaGeminiApi = 0;
const porModelo = {};
let costeMultimediaUsd = 0;
let imagenesRecibidas = 0;
let audiosRecibidos = 0;
let bytesMultimedia = 0;
let correosOk = 0;
let correosFallados = 0;

for (let desde = 1; desde <= total; desde += paralelo) {
  const lote = Array.from(
    { length: Math.min(paralelo, total - desde + 1) },
    (_, j) => desde + j,
  );
  const resultados = await Promise.allSettled(lote.map(enviarCarta));
  for (const r of resultados) {
    if (r.status !== 'fulfilled' || r.value.estado !== 200 || !r.value.datos.success) {
      fallos++;
      continue;
    }
    ok++;
    if (r.value.datos.fuente === 'gemini') conGemini++;
    else conPlantilla++;
    const m = r.value.datos.metricas ?? {};
    tokensEntrada += m.tokensEntrada ?? 0;
    tokensSalida += m.tokensSalida ?? 0;
    tokensPensamiento += m.tokensPensamiento ?? 0;
    costeUsd += m.costeEstimadoUsd ?? 0;
    if (m.via === 'vertex') viaVertex++;
    if (m.via === 'gemini-api') viaGeminiApi++;
    if (m.modeloUsado) porModelo[m.modeloUsado] = (porModelo[m.modeloUsado] ?? 0) + 1;
    if (r.value.datos.correo) {
      if (r.value.datos.correo.enviado) correosOk++;
      else correosFallados++;
    }
    const mm = r.value.datos.multimedia;
    if (mm) {
      costeMultimediaUsd += mm.costeMultimediaUsd ?? 0;
      if (mm.imagen?.datosBase64) {
        imagenesRecibidas++;
        bytesMultimedia += Math.round(mm.imagen.datosBase64.length * 0.75);
      }
      if (mm.audio?.datosBase64) {
        audiosRecibidos++;
        bytesMultimedia += Math.round(mm.audio.datosBase64.length * 0.75);
      }
    }
  }
  console.log(`...hechas ${Math.min(desde + paralelo - 1, total)}/${total}`);
}

const segundos = ((Date.now() - inicio) / 1000).toFixed(1);
const costeMedio = conGemini > 0 ? costeUsd / conGemini : 0;
console.log('\n=== RESUMEN DE GASTO (solo contadores) ===');
console.log(`destino: ${base}`);
console.log(`cartas enviadas: ${total} | ok: ${ok} | fallos: ${fallos}`);
console.log(`fuente gemini: ${conGemini} | plantilla: ${conPlantilla}`);
console.log(`via vertex: ${viaVertex} | via gemini-api: ${viaGeminiApi}`);
console.log(`modelos: ${JSON.stringify(porModelo)}`);
console.log(`tiempo total: ${segundos} s`);
console.log(`tokens entrada: ${tokensEntrada} | salida: ${tokensSalida} | pensamiento: ${tokensPensamiento}`);
console.log(`coste estimado IA (texto): ${costeUsd.toFixed(6)} USD`);
if (extendida) {
  console.log(`coste multimedia (imagen+audio): ${costeMultimediaUsd.toFixed(6)} USD`);
  console.log(`imagenes recibidas: ${imagenesRecibidas} | audios recibidos: ${audiosRecibidos} | bytes multimedia: ${bytesMultimedia}`);
  console.log(`correos enviados: ${correosOk} | correos fallados: ${correosFallados}`);
}
const costeTotal = costeUsd + costeMultimediaUsd;
const costeTotalMedio = conGemini > 0 ? costeTotal / conGemini : 0;
if (costeTotalMedio > 0) {
  console.log(`coste TOTAL medio por carta: ${costeTotalMedio.toFixed(6)} USD`);
  console.log(`proyeccion: 5 USD equivalen a aprox. ${Math.floor(5 / costeTotalMedio)} cartas`);
} else {
  console.log('coste medio: sin datos (revisa que haya metricas y que la IA responda)');
}
