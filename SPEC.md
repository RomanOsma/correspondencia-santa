# Especificación Técnica: La Correspondencia de Santa (versión final)

> Actualizado tras contrastar la guía del Día 4 / Clase 1. Este documento se
> actualiza primero y el código después, como pedía la guía.

## 1. Objetivo

Web navideña donde cualquiera escribe su carta a Santa y recibe al instante
la respuesta oficial del Polo Norte. Forma parte del reto «12 días con
Gemini» de Código Facilito × Google: Clase 1 (web + despliegue), Clase 2
(Gemini como Santa) y Clase 3 (guardar las cartas en Google Cloud).

## 2. Stack

- Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS 3.
- Respuestas de Santa: Gemini (clave API o Vertex AI vía SDK oficial
  `@google/genai` y ADC) con plantilla clásica de respaldo.
- Persistencia: Firestore (`@google-cloud/firestore`) en producción;
  `data/cartas.json` en desarrollo local.
- Despliegue: Google Cloud Run desde Dockerfile multi-etapa con salida
  `standalone`, puerto `PORT` (8080 en la imagen; Cloud Run lo inyecta).

## 3. Funcionalidades

- **Formulario** (panel izquierdo): nombre*, edad, ciudad/país,
  comportamiento, deseos de Navidad* (máx. 500 caracteres) y mensaje
  especial opcional. Contador de caracteres en «deseos».
- **Buzón de respuestas** (panel derecho): postal de Santa con destinatario,
  sello, duende asignado y estado de los renos. Acciones: copiar, imprimir/PDF
  y enviar otra carta. La cabecera indica el motor activo (Gemini/plantilla)
  y dónde se guardan las cartas.
- **Historial**: las cartas respondidas quedan en el navegador
  (`localStorage`) y en la base de datos; se consultan en `/admin/cartas`
  (con `ADMIN_TOKEN`) o con `GET /api/cartas`.
- **Ambiente**: nieve animada en canvas, sonido de cascabeles opcional y
  confeti al recibir la respuesta.

## 4. API

### `POST /api/carta` — enviar una carta

Payload: `{ nombre, edad?, ciudad?, comportamiento?, deseos, mensaje? }`
(nombre y deseos obligatorios; límites 80/500 caracteres).

La respuesta la genera `generarRespuesta()` en `src/lib/santa.ts`, en este
orden: Gemini con clave API → Gemini en Vertex AI (ADC, sin claves) →
plantilla de respaldo. Después la carta se guarda (ver §5).

Respuesta: `{ success, respuestaSanta, fuente: "gemini"|"plantilla", idCarta,
guardadoEn, detalles: { listaOficial, duendeAsignado, estadoRenos,
selloDigital, destinatario, ubicacion }, timestamp }`.

### `GET /api/cartas` — leer la base de datos (Clase 3)

Con cabecera `x-admin-token: <ADMIN_TOKEN>` (o `Authorization: Bearer …`).
Sin token configurado responde 401 en producción.

- `GET /api/cartas?limite=20` — últimas cartas.
- `GET /api/cartas?id=<uuid>` — una carta concreta (404 si no existe).

### `GET /api/health` — estado

`{ ok, geminiConfigurado, persistencia: "firestore"|"local", timestamp }`.
Útil para comprobar tras desplegar qué motor está activo.

## 5. Persistencia (Clase 3)

`src/lib/cartas-store.ts` guarda cada carta (datos + respuesta + fuente).

- **Firestore** si `USE_FIRESTORE=1` o hay `GOOGLE_CLOUD_PROJECT`:
  colección `FIRESTORE_COLLECTION` (defecto `cartas`). En Cloud Run usa la
  cuenta de servicio (ADC); localmente, tu `gcloud auth` o el emulador con
  `FIRESTORE_EMULATOR_HOST=localhost:8080`.
- **Local** en caso contrario: `data/cartas.json` (se regenera solo).

## 6. Variables de entorno

Ver `.env.example`. Resumen: `GEMINI_API_KEY`, `GEMINI_MODEL`,
`GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION`, `USE_FIRESTORE`,
`FIRESTORE_COLLECTION`, `FIRESTORE_EMULATOR_HOST`, `ADMIN_TOKEN`,
`CARTAS_DATA_DIR`.

## 7. Ejecución local

```bash
npm install
npm run dev                      # http://localhost:3000 (desarrollo)
npm run build
npm run start:standalone         # producción local (copia CSS y arranca)
ADMIN_TOKEN=tu-token node scripts/probar-clases.mjs   # pruebas Clases 2/3
```

⚠️ No uses `node .next/standalone/server.js` a pelo en local: Next no copia
`.next/static` dentro del standalone y la página saldría sin estilos. El
script anterior lo prepara; en Docker ya lo hace el Dockerfile.

## 8. Despliegue en Cloud Run

```bash
gcloud run deploy correspondencia-santa --source . --region us-central1 \
  --allow-unauthenticated --min-instances=0 --max-instances=2 \
  --set-env-vars "USE_FIRESTORE=1,ADMIN_TOKEN=tu-secreto,GOOGLE_CLOUD_LOCATION=global" \
  --set-secrets "GEMINI_API_KEY=gemini-api-key:latest"
```

Comprobar: la URL pública `/api/health` debe decir `persistencia: firestore`
y, si hay clave, `geminiConfigurado: true`. Probar también en incógnito.

## 9. Decisiones y pendientes

- La interfaz mantiene dos paneles (formulario/buzon) como en la Clase 1; el
  «historial» de la guía vive en dos sitios: `localStorage` (usuario) y la
  base de datos consultable en `/admin/cartas`.
- Pendiente de credenciales tuyas: clave de Gemini y cuenta de facturación
  normal para Firestore en la nube (los créditos del evento caducan en 24 h).
- MCP (guía del Día 7, Dom 13): servidor oficial `@google-cloud/gcloud-mcp`
  registrado en `.mcp.json` (Claude Code) y `.vscode/mcp.json` (VS Code);
  detalle, reglas de seguridad y pruebas en `docs/MCP.md`. Pendiente solo la
  verificación en el panel del editor. El crédito del evento del Dom 13 está
  aún **sin reclamar**: la práctica MCP es de solo lectura, pero no se
  desplegará ni se harán pruebas de gasto hasta reclamarlo.
