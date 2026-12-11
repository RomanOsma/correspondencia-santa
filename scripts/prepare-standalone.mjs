/**
 * Prepara el servidor standalone para ejecutarlo en local tal cual:
 * Next.js no copia los ficheros estáticos (.next/static) dentro de
 * .next/standalone, así que sin este paso el navegador recibe el HTML
 * sin CSS (página "pelada"). En Docker/Cloud Run ya lo hace el Dockerfile.
 *
 * Uso: node scripts/prepare-standalone.mjs
 */
import { cpSync, existsSync } from 'fs';
import path from 'path';

const raiz = process.cwd();
const destinoStatic = path.join(raiz, '.next', 'standalone', '.next', 'static');
const origenStatic = path.join(raiz, '.next', 'static');

if (!existsSync(origenStatic)) {
  console.error('No existe .next/static: ejecuta primero "npm run build".');
  process.exit(1);
}

cpSync(origenStatic, destinoStatic, { recursive: true, force: true });
console.log(`CSS y estáticos copiados a ${destinoStatic}`);

const publico = path.join(raiz, 'public');
if (existsSync(publico)) {
  cpSync(publico, path.join(raiz, '.next', 'standalone', 'public'), {
    recursive: true,
    force: true,
  });
  console.log('Carpeta public copiada al standalone.');
}
