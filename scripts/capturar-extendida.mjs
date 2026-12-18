#!/usr/bin/env node
/*
 * Captura automatica de la version extendida para el README.
 *
 * Requiere un Chrome con depuracion remota en el puerto 9223, por ejemplo:
 *   chrome --headless --remote-debugging-port=9223 --user-data-dir=%TEMP%\santa-shot-cdp about:blank
 *
 * Rellena el formulario con una carta de ejemplo marcando la version
 * extendida, espera a que lleguen la imagen y el audio, y guarda la
 * captura en docs/demo-extendida-respuesta.png.
 *
 * OJO: genera una carta extendida real (con coste de IA). Uso:
 *   node scripts/capturar-extendida.mjs https://TU-URL.run.app
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

const url = process.argv[2] || 'https://correspondencia-santa-frhag7rb4q-uc.a.run.app';
const salida = path.resolve('docs/demo-extendida-respuesta.png');
const puerto = process.env.CDP_PORT || '9223';

const destino = await fetch(
  `http://127.0.0.1:${puerto}/json/new?${encodeURIComponent(url)}`,
  { method: 'PUT' },
).then((r) => r.json());
if (!destino.webSocketDebuggerUrl) throw new Error('No se pudo abrir la pestana de depuracion');

const ws = new WebSocket(destino.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.addEventListener('open', res, { once: true });
  ws.addEventListener('error', rej, { once: true });
});

let siguienteId = 1;
const pendientes = new Map();
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pendientes.has(msg.id)) {
    pendientes.get(msg.id)(msg);
    pendientes.delete(msg.id);
  }
});
function enviar(method, params = {}) {
  const id = siguienteId++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve) => pendientes.set(id, resolve));
}
async function evaluar(expresion) {
  const r = await enviar('Runtime.evaluate', {
    expression: expresion,
    awaitPromise: true,
    returnByValue: true,
  });
  if (r.result?.exceptionDetails) {
    throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400));
  }
  return r.result?.result?.value;
}
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

await enviar('Page.enable');
await enviar('Runtime.enable');
await enviar('Emulation.setDeviceMetricsOverride', {
  width: 1400,
  height: 1000,
  deviceScaleFactor: 1,
  mobile: false,
});
await enviar('Page.navigate', { url });

// Esperar al formulario
for (let i = 0; i < 30; i++) {
  const listo = await evaluar(`document.querySelectorAll('form textarea').length >= 2`);
  if (listo) break;
  await dormir(1000);
}

const rellenado = await evaluar(`(() => {
  const setVal = (el, v) => {
    const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
    if (desc && desc.set) desc.set.call(el, v); else el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const textos = document.querySelectorAll('form input[type="text"]');
  setVal(textos[0], 'Ejemplo');
  setVal(document.querySelector('form input[type="number"]'), '8');
  setVal(textos[1], 'Cáceres');
  const areas = document.querySelectorAll('form textarea');
  setVal(areas[0], 'Un telescopio para ver las estrellas');
  setVal(areas[1], 'Carta de ejemplo para la captura del README');
  const cb = document.querySelector('form input[type="checkbox"]');
  if (cb && !cb.checked) cb.click();
  return { textos: textos.length, checkbox: cb ? cb.checked : null };
})()`);
console.log('formulario:', JSON.stringify(rellenado));

await evaluar(`(() => {
  const btn = document.querySelector('form button[type="submit"]');
  if (btn) btn.click();
  return !!btn;
})()`);

// Esperar a imagen + audio (la extendida tarda: carta + imagen + voz)
let completa = false;
for (let i = 0; i < 60; i++) {
  completa = await evaluar(
    `!!document.querySelector('audio') && !!document.querySelector('img[alt*="Ilustración"]')`,
  );
  if (completa) break;
  await dormir(4000);
}
if (!completa) {
  const estado = await evaluar(`document.body.innerText.slice(0, 300)`);
  console.error('No llego la version extendida. Estado:', estado);
  process.exit(3);
}

await evaluar(`document.querySelector('audio')?.scrollIntoView({ block: 'center' })`);
await dormir(1500);
const altura = await evaluar(`document.documentElement.scrollHeight`);
const shot = await enviar('Page.captureScreenshot', {
  format: 'png',
  captureBeyondViewport: true,
  clip: { x: 0, y: 0, width: 1400, height: Math.min(altura || 1600, 4000), scale: 1 },
});
const datos = shot.result?.data;
if (!datos) throw new Error('La captura no devolvio datos');
await writeFile(salida, Buffer.from(datos, 'base64'));
console.log(`captura guardada: ${salida}`);
ws.close();
process.exit(0);
