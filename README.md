# 🎅 La Correspondencia de Santa — versión final

![Correspondencia de Santa: web navideña con Gemini como Santa y cartas en Firestore](assets/banner-santa.png)

**Demo en vivo:** https://correspondencia-santa-897856404371.us-central1.run.app (Cloud Run; puede tardar unos segundos en responder si el servicio estaba dormido)

![Captura de la web de la Correspondencia de Santa en local: formulario de la carta y buzón de respuestas](docs/demo-santa.png)

Web donde los niños escriben su carta a Santa y reciben la respuesta del Polo Norte.

Esta carpeta es la **versión mejorada/final** del proyecto. La carpeta original
(`correspondencia-santa/`) no se ha tocado.

## Capturas

Respuesta de Santa a una carta de ejemplo:

![Carta respondida por Santa en pergamino, con el formulario a la izquierda](docs/demo-santa1.png)

Cartas guardadas consultadas desde la administración (Firestore):

![Panel de administración con la lista de cartas guardadas en la base de datos](docs/demo-santa3.png)

## Qué hace cada clase del curso

| Clase | Qué implementa esta versión |
|---|---|
| **Clase 1** (Jue 10) | Web en Next.js + despliegue en Google Cloud Run con Dockerfile (`output: 'standalone'`), puerto dinámico `PORT` y escala a cero. |
| **Clase 2** (Lun 14) | Gemini convertido en Santa con un *system prompt* (`src/lib/santa-prompt.ts`). Llamada REST a `generativelanguage.googleapis.com` desde `src/lib/gemini.ts`. Si no hay clave o falla, responde una plantilla de respaldo equivalente. |
| **Tarea práctica 2** (Mar 15) | El system prompt completo y razonado está en [`docs/SYSTEM_PROMPT.md`](docs/SYSTEM_PROMPT.md), listo para compartir. |
| **Clase 3** (Jue 17) | Las cartas se guardan en **Firestore** (Google Cloud) vía `src/lib/cartas-store.ts`, colección `cartas`. Sin Firestore configurado, se guardan en `data/cartas.json` para desarrollo local. |
| **Guía MCP** (Dom 13) | Plantilla de preparación en [`docs/MCP.md`](docs/MCP.md) (se completa siguiendo la guía oficial cuando se publique). |
| **Entregable final** (Vie 18) | Este README + URL pública desplegada. |

## Mejoras extra respecto a la primera versión

- 🤖 **IA real (Gemini)** con su prompt documentado, y plantilla de respaldo para que la web nunca falle.
- 🗄️ **Base de datos en Google Cloud** (Firestore) con endpoint `GET /api/cartas` protegido por token.
- 📜 **Historial en el navegador**: las cartas respondidas se guardan en `localStorage` y se pueden rever/borrar.
- 🏷️ **Badge de fuente**: la respuesta indica si la escribió Gemini o la plantilla.
- ✅ **Validación y límites**: longitudes máximas en el servidor (80/500 caracteres) y contador en el formulario.
- ❤️ **`/api/health`**: comprueba que el servicio está vivo e indica si Gemini/Firestore están configurados.
- 🔔 **Metadatos** y estructura listos para imprimir la carta en PDF.

## Adelanto de las prácticas 2 y 3: qué está hecho y qué falta activar

Por fuera la web se parece a la Clase 1, pero por dentro ya no es la misma:

| | Tu versión de ayer (Clase 1) | Esta versión final |
|---|---|---|
| **Quién escribe la respuesta** | Plantilla fija en el código (`route.ts`) | **Gemini** con el *system prompt* de Santa (`src/lib/gemini.ts` + `santa-prompt.ts`), con la plantilla solo como respaldo si no hay clave |
| **System prompt** | No existía | ✅ Escrito y explicado en [`docs/SYSTEM_PROMPT.md`](docs/SYSTEM_PROMPT.md) — entregable de la tarea práctica 2 |
| **Base de datos** | Ninguna: las cartas se perdían al responder | ✅ **Firestore** (colección `cartas`) vía `src/lib/cartas-store.ts`; en local, `data/cartas.json` |
| **Leer cartas guardadas** | Imposible | ✅ `GET /api/cartas` (protegido con `ADMIN_TOKEN`, admite `?id=`) y pantalla **`/admin/cartas`** |
| **Estado visible** | — | La cabecera muestra «Gemini conectado / plantilla» y dónde se guardan las cartas (`/api/health`) |
| **Historial del usuario** | No | ✅ Últimas cartas en el navegador (localStorage) |
| **Versiones** | Next 14.2.23 | Next 15 + React 19 (parcheado) |

**Para activarlo de verdad (2 credenciales, nada de código):**

1. **Gemini (Clase 2):** crea una clave en <https://aistudio.google.com/apikey> y ponla como `GEMINI_API_KEY` (en local, en `.env.local`; en Cloud Run, como Secret Manager). La cabecera pasará a decir «Gemini conectado 🤖» y cada respuesta llevará la insignia «creada con IA».
2. **Firestore (Clase 3):** con una cuenta de facturación normal, crea la base de datos (comandos abajo) y despliega con `USE_FIRESTORE=1`. En local también puedes practicar sin nube con el emulador: `FIRESTORE_EMULATOR_HOST=localhost:8080 USE_FIRESTORE=1 npm run dev`.

**Probar el conjunto:** `ADMIN_TOKEN=tu-token node scripts/probar-clases.mjs` (con el servidor en marcha).

## Ejecutar en local

```bash
npm install
cp .env.example .env.local   # rellena GEMINI_API_KEY si quieres IA real
npm run dev                  # http://localhost:3000
```

Sin ninguna variable funciona igual: responde la plantilla y guarda en `data/cartas.json`:

```bash
curl -s http://localhost:3000/api/health
curl -s -X POST http://localhost:3000/api/carta -H 'Content-Type: application/json' \
  -d '{"nombre":"Mateo","edad":8,"ciudad":"Madrid","deseos":"Un telescopio","mensaje":"¿Cómo se llama tu reno favorito?"}'
curl -s http://localhost:3000/api/cartas        # en dev no exige token
```

## Variables de entorno

| Variable | Para qué | Obligatoria |
|---|---|---|
| `GEMINI_API_KEY` | Clave de Gemini (AI Studio). Sin ella se usa la plantilla. | No |
| `GEMINI_MODEL` | Modelo, por defecto `gemini-2.5-flash`. | No |
| `USE_FIRESTORE=1` | Guardar en Firestore en vez de fichero local. | Para Clase 3 en producción |
| `GOOGLE_CLOUD_PROJECT` | Proyecto de Firestore (en Cloud Run se detecta solo). | No |
| `FIRESTORE_COLLECTION` | Colección de cartas (defecto `cartas`). | No |
| `ADMIN_TOKEN` | Token para leer `GET /api/cartas`. | Sí, en producción |
| `CARTAS_DATA_DIR` | Carpeta del fichero local (defecto `./data`). | No |

## Preparar Firestore (Clase 3)

Con la cuenta de facturación ya activa (tus créditos del evento caducaron; ver
notas de despliegue abajo):

```bash
gcloud config set project TU_PROJECT_ID

# Base de datos Firestore (modo nativo)
gcloud firestore databases create --location=us-central1 --type=firestore-native

# Dar permiso a la cuenta de servicio de Cloud Run para escribir cartas
gcloud projects add-iam-policy-binding TU_PROJECT_ID \
  --member="serviceAccount:TU_PROJECT_NUMBER-compute@developer.gserviceaccount.com" \
  --role="roles/datastore.user"
```

## Desplegar en Google Cloud Run

```bash
gcloud run deploy correspondencia-santa --source . --region us-central1 \
  --allow-unauthenticated \
  --min-instances=0 --max-instances=2 \
  --set-env-vars "USE_FIRESTORE=1,ADMIN_TOKEN=tu-secreto" \
  --set-secrets "GEMINI_API_KEY=gemini-api-key:latest"
```

> `--min-instances=0` es importante: mantiene la capa gratuita (2 millones de
> peticiones/mes). Con mínimo 1 la instancia encendida consumiría la cuota y
> empezaría a facturar. La clave de Gemini se guarda como Secret Manager
> (`gemini-api-key`), nunca en el código.

Comprobación tras desplegar:

```bash
curl https://TU-URL/run.app/api/health
curl -H "x-admin-token: tu-secreto" "https://TU-URL/run.app/api/cartas?limite=5"
```

## Notas sobre los créditos de 5 $

El crédito `GDP - Codelab` del evento era de **un solo uso y 24 horas**
(10 → 11 dic 2026): caducó el plazo, no el saldo. Al caducar, esa cuenta de
facturación deja de valer y el servicio de Cloud Run puede detenerse. Para el
entregable final hace falta una cuenta de facturación normal: Cloud Run tiene
capa gratuita permanente (2 M peticiones/mes, 180 000 vCPU-segundos,
360 000 GiB-segundos), pero exige tarjeta y usar `--min-instances=0`.

## Estructura

```
src/
  app/
    page.tsx                 Página principal
    api/carta/route.ts       POST: Gemini (o plantilla) + guardar carta
    api/cartas/route.ts      GET: listar cartas (protegido con ADMIN_TOKEN)
    api/health/route.ts      GET: estado del servicio
    admin/cartas/page.tsx    Pantalla para ver las cartas guardadas (Clase 3)
  components/
    SantaApp.tsx             Formulario, respuesta, historial local
    SnowEffect.tsx           Nieve animada (canvas)
  lib/
    santa-prompt.ts          ⭐ System prompt de Santa (tarea práctica 2)
    gemini.ts                Llamada REST a Gemini con respaldo
    cartas-store.ts          ⭐ Firestore (producción) / fichero local (dev)
docs/
  SYSTEM_PROMPT.md           Prompt explicado para compartir
  MCP.md                     Preparación de la guía MCP
```
