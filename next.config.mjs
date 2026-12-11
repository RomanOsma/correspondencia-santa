import path from 'path';
import { fileURLToPath } from 'url';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  // Los SDK de Google se importan dinámicamente: sin esto no entran en el
  // standalone y fallan en Cloud Run (Firestore/Vertex no disponibles).
  serverExternalPackages: ['@google-cloud/firestore', '@google/genai'],
  // Esta carpeta es un proyecto independiente de la carpeta original
  outputFileTracingRoot: projectRoot
};

export default nextConfig;
