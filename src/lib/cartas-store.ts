import { promises as fs } from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
// Import estático (no dinámico): con import() el bundle de producción
// perdía el constructor ("a is not a constructor" en Cloud Run). El paquete
// está en serverExternalPackages, así que se carga con require de Node.
import { Firestore } from '@google-cloud/firestore';

/**
 * Persistencia de cartas (Clase 3 del curso: base de datos en Google Cloud).
 *
 * - Si USE_FIRESTORE=1 (o hay GOOGLE_CLOUD_PROJECT), guarda en Firestore
 *   usando la cuenta de servicio de Cloud Run (ADC). Colección: `cartas`.
 * - Si no, guarda en un fichero local data/cartas.json para poder probar
 *   todo en tu ordenador. En Cloud Run ese fichero es efímero: por eso en
 *   producción se recomienda Firestore.
 */

export interface CartaGuardada {
  id: string;
  nombre: string;
  edad?: string | number;
  ciudad?: string;
  comportamiento?: string;
  deseos: string;
  mensaje?: string;
  respuestaSanta: string;
  fuente: 'gemini' | 'plantilla';
  // Medidor de gasto (rama experimento/gasto-pro): solo contadores, sin contenido extra.
  modeloUsado?: string;
  viaIa?: string;
  tokensEntrada?: number;
  tokensSalida?: number;
  tokensPensamiento?: number;
  tokensTotales?: number;
  costeEstimadoUsd?: number;
  // Version extendida (imagen + audio): solo contadores y estado del correo.
  // Nunca se guarda el email ni los binarios en la ficha de la carta.
  versionExtendida?: boolean;
  costeMultimediaUsd?: number;
  modeloImagen?: string;
  modeloAudio?: string;
  correoEnviado?: boolean;
  guardadoEn: string; // 'firestore' | 'local'
  fecha: string; // ISO
}

const COLECCION = process.env.FIRESTORE_COLLECTION || 'cartas';

function usarFirestore(): boolean {
  return (
    process.env.USE_FIRESTORE === '1' ||
    Boolean(process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT)
  );
}

function rutaDatosLocal(): string {
  const dir = process.env.CARTAS_DATA_DIR || path.join(process.cwd(), 'data');
  return path.join(dir, 'cartas.json');
}

async function leerLocal(): Promise<CartaGuardada[]> {
  try {
    const raw = await fs.readFile(rutaDatosLocal(), 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function escribirLocal(cartas: CartaGuardada[]): Promise<void> {
  const ruta = rutaDatosLocal();
  await fs.mkdir(path.dirname(ruta), { recursive: true });
  await fs.writeFile(ruta, JSON.stringify(cartas, null, 2), 'utf-8');
}

async function crearFirestore() {
  const projectId =
    process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || undefined;
  // Emulador local de Firestore (Clase 3 sin tocar la nube, ver README):
  // FIRESTORE_EMULATOR_HOST=localhost:8080 gcloud emulators firestore start
  const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
  const opciones: Record<string, unknown> = {
    // Las cartas traen campos opcionales undefined (edad, mensaje...):
    // sin esto Firestore rechaza el documento entero.
    ignoreUndefinedProperties: true,
  };
  if (projectId) opciones.projectId = projectId;
  if (emulatorHost) {
    opciones.projectId = projectId || 'demo-santa';
    opciones.host = emulatorHost;
    opciones.ssl = false;
  }
  return new Firestore(opciones);
}

async function guardarEnFirestore(carta: CartaGuardada): Promise<void> {
  const firestore = await crearFirestore();
  await firestore.collection(COLECCION).doc(carta.id).set(carta);
}

async function leerFirestore(limite: number): Promise<CartaGuardada[]> {
  const firestore = await crearFirestore();
  const snap = await firestore
    .collection(COLECCION)
    .orderBy('fecha', 'desc')
    .limit(limite)
    .get();
  return snap.docs.map((d: any) => d.data() as CartaGuardada);
}

export async function guardarCarta(
  carta: Omit<CartaGuardada, 'id' | 'guardadoEn' | 'fecha'>,
): Promise<CartaGuardada> {
  const registro: CartaGuardada = {
    ...carta,
    id: randomUUID(),
    guardadoEn: usarFirestore() ? 'firestore' : 'local',
    fecha: new Date().toISOString(),
  };

  if (usarFirestore()) {
    await guardarEnFirestore(registro);
  } else {
    const existentes = await leerLocal();
    existentes.unshift(registro);
    await escribirLocal(existentes.slice(0, 500));
  }

  return registro;
}

export async function listarCartas(limite = 50): Promise<CartaGuardada[]> {
  if (usarFirestore()) {
    return leerFirestore(limite);
  }
  const todas = await leerLocal();
  return todas.slice(0, limite);
}

/** Recupera una carta por su ID (prueba de lectura puntual en la BD). */
export async function obtenerCarta(id: string): Promise<CartaGuardada | null> {
  if (usarFirestore()) {
    const firestore = await crearFirestore();
    const snap = await firestore.collection(COLECCION).doc(id).get();
    return snap.exists ? (snap.data() as CartaGuardada) : null;
  }
  const todas = await leerLocal();
  return todas.find((c) => c.id === id) ?? null;
}
