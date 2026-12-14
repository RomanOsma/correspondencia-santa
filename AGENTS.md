# Instrucciones para agentes de IA — La Correspondencia de Santa

> Este fichero dice cómo trabajar en este proyecto. Léelo antes de hacer
> cambios. Está pensado para agentes genericos (CLAUDE.md remite a este).

## Quién es el usuario y cómo responder

- Está empezando a programar con IA. Habla **español**: responde en español,
  con calma, paso a paso y sin dar por hecho el vocabulario técnico.
  Explica el **porqué** de los pasos, no solo el comando a copiar.
- Sigue el reto **«12 días con Gemini» de Código Facilito × Google** copiando
  y pegando las guías. No le avergüences por ello: es su primera pasada.
- Su editor real es **VS Code + Claude Code** (vía API key de OpenRouter),
  aunque tenga Antigravity instalado y casi no lo use. Cuando una guía del
  curso mencione Antigravity, traduce el paso a VS Code + Claude Code.

## Antes de ejecutar cambios

- Para tareas de **solo lectura** (revisar, explicar, diagnosticar): actúa
  directamente.
- Para **crear o modificar** archivos, carpetas, configuración o scripts:
  primero explica el plan en lenguaje sencillo y **espera su confirmación**
  («sí») antes de ejecutar. Nada por iniciativa propia.
- Pide confirmación expresa antes de: cualquier gasto (llamadas a IA,
  despliegues, crear recursos), commits/pushes, reescribir historial y
  cualquier acción difícil de deshacer. En seguridad manda la regla de la
  guía MCP: leer el comando exacto antes de aprobarlo; nada de «aprobar
  siempre» para operaciones de escritura.

## Git limpio (muy importante)

- **Sin atribuciones de la IA en los commits**: nada de `Co-Authored-By:`
  ni líneas tipo «Generated with…». El historial debe quedar solo a nombre
  del usuario. Si una herramienta las añade, quitarlas (amend del último
  commit si es el tip; reescritura solo con su OK explícito).
- Las ramas son dos líneas separadas y no se mezclan sin comparar:
  - `main` = versión **original/estable** entregable.
  - `experimental` = versión **extendida** (experimento de gasto).
  - **No fusionar `experimental` en `main`** sin revisar el gasto real en
    Cloud Console y sin el OK del usuario.
- Nunca commitear `.env*`, tokens ni claves (ver «Secretos»).

## Secretos: nunca se muestran ni se guardan

- No imprimir, pegar en chat/docs/git ni guardar en memoria/claves, tokens
  ni contraseñas. Si algo secreto aparece en una salida, no lo reproduzcas:
  avisa y recomienda rotarlo.
- Las claves viven donde corresponde: `.env.local` (solo local, ignorado
  por git), variables de entorno de Cloud Run o **Secret Manager**.
- `ADMIN_TOKEN` hoy va como variable de entorno en texto plano del servicio:
  en el próximo despliegue debería pasar a Secret Manager, igual que las
  API keys. Si se expone, se rota (el script de despliegue genera uno nuevo
  en cada ejecución y lo muestra una sola vez).

## El proyecto en una página

Web navideña: un niño escribe su carta a Santa y recibe la respuesta del
Polo Norte. Stack: **Next.js 15 + React 19 + TypeScript + Tailwind 3**.

- Respuesta de Santa (`src/lib/santa.ts`): Gemini API → Vertex AI/ADC →
  plantilla de respaldo. *System prompt* en `src/lib/santa-prompt.ts`
  (documentado en `docs/SYSTEM_PROMPT.md`, tarea práctica 2).
- Persistencia (`src/lib/cartas-store.ts`): Firestore si
  `USE_FIRESTORE=1`, si no `data/cartas.json`. Lectura protegida:
  `GET /api/cartas` con cabecera `x-admin-token` y pantalla `/admin/cartas`.
- Rama `experimental`: modelo Pro sin capa gratuita, Vertex primero
  (`SANTA_USAR_VERTEX=1`), medidor de gasto (`src/lib/gasto.ts`),
  versión extendida con imagen (`src/lib/multimedia.ts`: Imagen vía
  `generateContent`) + audio TTS (voz `Charon`) y correo opcional por
  SendGrid apagado por defecto (`src/lib/correo.ts`). El email del adulto
  y los binarios **no se guardan** en la ficha, solo contadores. El vídeo
  (Veo) quedó como spike/fase 2 (asíncrono; ver `docs/GASTO-CREDITO.md`).
- Despliegue: Cloud Run desde Dockerfile standalone, puerto `PORT` y
  **`--min-instances=0`** (imprescindible para la capa gratuita).
- **Procedencia GCP:** el crédito del evento caduca en ~24 h; el proyecto
  no. Estable: `gdp-event-n54flx` (11-dic). Experimental vigente:
  `gdp-event-v2ugjf` (12-dic): cada día se reclama el crédito nuevo y se
  reenlaza la facturación al mismo proyecto
  (`scripts/configurar-dia.ps1` lo pregunta todo por consola;
  `scripts/desplegar-hoy.ps1` despliega).

## Cómo arrancarlo y comprobarlo

Guía completa en [COMO-ARRANCAR.txt](COMO-ARRANCAR.txt). Resumen:

```bash
npm install
npm run dev        # http://localhost:3000
```

- `GET /api/health` dice motor y persistencia activos.
- `scripts/probar-clases.mjs` prueba las Clases 2/3 (servidor en marcha).
- `scripts/probar-gasto.mjs` mide gasto con cartas sintéticas: **cada
  carta cuesta dinero real** si el destino es Cloud Run; lleva guarda
  anti-local (exige `--url` o `--local` a propósito). Es una estimación;
  la factura válida es Cloud Console (tarda horas en reflejarse).
- Nunca usar `node .next/standalone/server.js` a pelo en local sin preparar
  los estáticos (`npm run start:standalone` sí; ver SPEC.md §7).

## Herramientas del editor (MCP)

- Servidor oficial `@google-cloud/gcloud-mcp` registrado en `.mcp.json`
  (Claude Code; en Windows `cmd /c npx`, verificado por *handshake*) y en
  `.vscode/mcp.json` (VS Code). Guía y pruebas en [docs/MCP.md](docs/MCP.md).
- Uso por defecto: **solo lectura** (listar/describir servicios y APIs,
  aprobar comando a comando). Crear recursos o desplegar consume crédito.
- En Windows, `gcloud` funciona en PowerShell (`gcloud.ps1`); desde Git Bash
  puede fallar por el *stub* de Python de la Microsoft Store (ver MCP.md).

## Documentación de referencia

- [README.md](README.md) — visión general, despliegue y variables de entorno.
- [SPEC.md](SPEC.md) — especificación técnica (API, persistencia, despliegue).
- [docs/GASTO-CREDITO.md](docs/GASTO-CREDITO.md) — experimento del crédito de 5 $.
- [docs/MCP.md](docs/MCP.md) — MCP del Día 7 paso a paso.

## Al terminar el curso (plan ya pedido)

Cuando acabe los 12 días, el usuario pedirá un **resumen completo desde
cero** de todo lo hecho (instalar, qué hace cada archivo en palabras
llanas y en qué orden se construye) para enseñarlo a un compañero que no
pudo asistir y que solo sabe abrir VS Code y hacer un «hola mundo».
Preparar ese resumen partiendo de cero absoluto, sin asumir nada.
