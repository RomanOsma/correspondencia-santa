# Experimento de gasto del credito de 5 $ — rama `experimento/gasto-pro`

Esta rama es un **experimento sobre la rama estable `main`**. Si algo sale mal,
`git checkout main` devuelve la version estable intacta. No fusionar con `main`
hasta revisar el gasto real en Google Cloud Console.

## Objetivo

Comprobar cuanto y en que se puede gastar el credito temporal de 5 $ del evento
(24 h), en vez de que la capa gratuita lo absorba todo y no se descuente nada.

## Que cambia respecto a main

- Modelo por defecto: `gemini-3.1-pro-preview` (Pro, sin capa gratuita:
  2 $/M tokens de entrada, 12 $/M de salida+pensamiento). Variable `GEMINI_MODEL`.
- Salida maxima por respuesta: 1500 tokens (en main: 500).
  Variable `GEMINI_MAX_OUTPUT_TOKENS`.
- Timeout de la llamada: 120 s. Variable `GEMINI_TIMEOUT_MS`.
- `SANTA_USAR_VERTEX=1` fuerza la ruta Vertex AI/ADC primero: factura contra
  el proyecto de Cloud Run (la cuenta temporal del evento). Sin esa variable,
  el orden clasico es API key primero, Vertex despues.
- **Medidor**: cada carta guarda tokens de entrada/salida/pensamiento, modelo
  usado, via y coste estimado en USD (`src/lib/gasto.ts`). Es una estimacion;
  la factura valida es la de Cloud Console (Facturacion), que tarda horas.
- `scripts/probar-gasto.mjs`: manda cartas sinteticas en paralelo y suma
  tokens/coste sin imprimir contenido. Cada carta IA cuesta dinero real si el
  destino es Cloud Run: ese es justo el experimento.

## Estimaciones (dic-2026, tier estandar)

| Modelo | Coste aprox. por carta | Cartas aprox. para 5 $ |
|---|---|---|
| Pro, carta normal (~650 tok entrada, ~300 salida) | ~0,005 $ | ~1.000 |
| Pro, carta larga (respuesta larga + tope 4096) | ~0,024-0,035 $ | ~140-200 |
| Flash 3.8 actual (output 500 max) | ~0,0016-0,0035 $ | 1.400-3.000 |

Cloud Run con `min-instances=0` apenas suma: no es la palanca del gasto.

## Receta para esta noche (con el credito nuevo activo)

1. Reclamar el credito (cuenta de facturacion temporal nueva, 24 h).
2. Reenlazar el proyecto experimental a la cuenta nueva (o crear proyecto nuevo):
   `gcloud billing projects link gdp-event-v2ugjf --billing-account=ID_NUEVO`
   y verificar `billingEnabled=True`. (El `gdp-event-n54flx` del 11-dic quedó
   como despliegue estable; el experimental del 12-dic vive en `v2ugjf`, con
   la facturación del 13-dic ya enlazada.)
   Si el enlace falla, plan B: proyecto nuevo y pasar `-ProjectId` al script de despliegue.
3. Crear una API key de Gemini API en AI Studio **bajo ese proyecto**
   (solo Generative Language API). La clave se escribe en la terminal
   cuando la pida el script; nunca en el chat ni en el codigo.
4. Desplegar la rama experimental (defaults ya maximizados: Vertex primero,
   Pro, respuesta larga, tope 4096):
   `powershell -ExecutionPolicy Bypass -File .\scripts\desplegar-hoy.ps1`
   Guardar la URL y el `ADMIN_TOKEN` que imprime el script. OJO: si Vertex
   fallara, el respaldo es la API key, asi que la clave del paso 3 debe ser
   del proyecto del credito; si gastara en otro proyecto, no cuenta aqui.
5. Comprobar `/api/health` (geminiConfigurado/firestore) y una carta manual.
6. Medir primero en pequeno y mirar el desglose por via que imprime:
   `node scripts/probar-gasto.mjs --cartas=5 --paralelo=1 --url=TU_URL`
   Debe salir `via vertex` mayoritario y modelo Pro. Si sale todo
   `via gemini-api`, parar: revisar logs de Cloud Run (error de Vertex) y
   el proyecto de la clave antes de seguir gastando.
7. Escalar tandas segun coste medio: `--cartas=20 --paralelo=5`, luego
   `--cartas=100 --paralelo=10`. Parar al llegar a ~4,50 $ estimados
   (dejar margen: la consola de facturacion va con retraso).
7. Vigilar en Cloud Console -> Facturacion el gasto real por servicio
   (Gemini/Vertex deberian aparecer; Cloud Run, casi 0).

## Al terminar las 24 h

- El credito caduca y la cuenta temporal deja de valer: el servicio puede
  dejar de responder. Es lo esperado, igual que la vez anterior.
- Para volver a la estable: `git checkout main` y redesplegar con el script
  de `main` cuando haya cuenta normal. No fusionar esta rama sin revisar.

## Donde NO se gasta el credito

Antigravity (IDE/CLI/app) tiene su propia cuota (%) y no toca estos creditos
salvo que pongas tu API key en ajustes (App/CLI; en el IDE no se puede).
Los creditos son solo para servicios de Google Cloud del proyecto enlazado.

## Fase 2: version extendida con imagen y audio (implementado en esta rama)

Idea: la web sigue respondiendo la carta normal. Como extra opcional
(checkbox en el formulario), Santa genera ademas la ilustracion del regalo
y el audio leyendo la respuesta, y los muestra en pantalla. Si hay un
proveedor de correo configurado (SendGrid), tambien los envia adjuntos al
correo de un adulto que se indique en el formulario:

1. Carta de Santa ya generada (texto, modo Pro de esta rama).
2. Imagen del regalo deseado con Vertex AI Imagen (~0,04 $/imagen).
3. Audio de la respuesta leida en voz alta (Cloud TTS / Gemini TTS).
4. Opcional y solo en pruebas: clip de video de ~8 s con Veo (~0,80 $/clip).

En esta primera version las piezas se devuelven en la propia respuesta
(la imagen y el audio se ven/escuchan en pantalla; por correo van como
adjuntos si SendGrid esta configurado). Imagen y audio van en paralelo
tras la carta: suman ~20-60 s a la espera. El video, en cambio, tarda
minutos y dentro de una peticion web daria timeout: por eso queda fuera.

Coste por carta extendida (sin video): carta Pro ~0,033 $ + imagen
~0,04 $ + audio ~0,02-0,04 $ = ~0,09-0,11 $ por unidad. Con video
serian ~0,86 $ por unidad (los 5 $ en unos 6 clips).

Estado tras la decision de esta noche:

- Imagen y audio: implementados en `src/lib/multimedia.ts` (Vertex AI,
  en paralelo tras la carta; si fallan, la carta normal llega igual).
  Coste medido por carta extendida en las pruebas: ver salida de
  `scripts/probar-gasto.mjs --extendida`.
- Correo: implementado en `src/lib/correo.ts` via SendGrid REST, pero
  **apagado por defecto**: sin `SENDGRID_API_KEY` + `SENDGRID_FROM` en el
  entorno no se envia nada (la extendida se ve en pantalla). Para
  activarlo: cuenta SendGrid, remitente verificado (SP/DKIM), secreto
  `sendgrid-api-key` en Secret Manager y variable `SENDGRID_FROM`.
  El email solo se usa para ese envio; no se guarda en la ficha.
- Video (Veo): NO implementado. Es asincrono (minutos) y necesitaria
  Cloud Tasks + polling + almacenamiento; queda como fase siguiente.
- Privacidad de menores: el campo de correo pide el de un adulto y se
  explica en el formulario que no se guarda. Nada de emails de ninos
  como destinatarios directos.
