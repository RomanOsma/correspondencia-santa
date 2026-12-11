/**
 * Prueba automática de las Clases 2 y 3 contra un servidor en marcha.
 *
 * Uso:
 *   1) Arranca el servidor:  npm run build && npm start   (o node .next/standalone/server.js)
 *   2) ADMIN_TOKEN=tu-token node scripts/probar-clases.mjs
 *      BASE_URL=http://localhost:3000 por defecto.
 *
 * Comprueba: salud del servicio, envío de carta (con guardado), lectura
 * por ID y listado protegido. Sin GEMINI_API_KEY la respuesta será la
 * plantilla (fuente="plantilla"); con clave debe salir fuente="gemini".
 */
const BASE = process.env.BASE_URL || 'http://localhost:3000';
const TOKEN = process.env.ADMIN_TOKEN || '';

let fallos = 0;
function ok(cond, etiqueta) {
  console.log(`${cond ? '✅' : '❌'} ${etiqueta}`);
  if (!cond) fallos++;
}

const salud = await (await fetch(`${BASE}/api/health`)).json();
ok(salud.ok === true, `Health OK (Gemini: ${salud.geminiConfigurado}, persistencia: ${salud.persistencia})`);

const resCarta = await fetch(`${BASE}/api/carta`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    nombre: 'Mateo',
    edad: 8,
    ciudad: 'Madrid',
    comportamiento: 'Excelente',
    deseos: 'Un telescopio para ver las estrellas',
    mensaje: '¿Cómo se llama tu reno favorito?',
  }),
});
const carta = await resCarta.json();
ok(carta.success === true, `POST /api/carta responde (fuente: ${carta.fuente}, guardada en: ${carta.guardadoEn})`);
ok(Boolean(carta.idCarta), `La carta tiene ID de base de datos: ${carta.idCarta}`);

const headers = TOKEN ? { 'x-admin-token': TOKEN } : {};
const sinToken = await fetch(`${BASE}/api/cartas`);
ok(sinToken.status === 401 || !TOKEN, 'GET /api/cartas sin token → 401 (si hay ADMIN_TOKEN)');

if (carta.idCarta) {
  const resUna = await fetch(`${BASE}/api/cartas?id=${carta.idCarta}`, { headers });
  const una = await resUna.json();
  ok(una.success === true && una.carta?.nombre === 'Mateo', 'GET /api/cartas?id= devuelve la carta por ID');
}

const resLista = await fetch(`${BASE}/api/cartas?limite=5`, { headers });
const lista = await resLista.json();
ok(lista.success === true && lista.total >= 1, `GET /api/cartas lista ${lista.total} carta(s)`);

console.log(fallos === 0 ? '\n🎅 Todas las pruebas pasan.' : `\n⚠️ ${fallos} prueba(s) fallaron.`);
process.exit(fallos === 0 ? 0 : 1);
