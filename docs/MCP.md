# Guía Día 7 — Conecta tu agente con Google Cloud usando MCP

> Estado: **configuración aplicada en este repo** (13-dic-2026). Guía oficial:
> «Guía Día 7: Conecta tu agente con Google Cloud usando MCP» (Reto 12 días de
> Gemini, Código Facilito + Google).
> Objetivo: que el agente del editor consulte tu proyecto (Cloud Run y APIs)
> sin abrir la consola web. **Hoy solo se lee; no se crea ni despliega nada.**

## Qué se ha configurado en este proyecto

| Fichero | Cliente | Formato |
|---|---|---|
| `.mcp.json` (raíz) | Claude Code | `mcpServers` |
| `.vscode/mcp.json` | VS Code (MCP nativo) | `servers` |
| `mcp_config.json` (configuración de usuario) | Antigravity | `mcpServers` — bloque abajo |

Los tres registran el mismo servidor oficial de Google, que se descarga con
`npx` la primera vez y hereda tu sesión de `gcloud` (sin claves en ficheros):

```json
{
  "mcpServers": {
    "google-cloud": {
      "command": "npx",
      "args": ["-y", "@google-cloud/gcloud-mcp"]
    }
  }
}
```

En VS Code la clave principal es `servers` en vez de `mcpServers`; el resto es
idéntico. Al arrancar el cliente, el servidor debe aparecer en verde/conectado
en su panel MCP.

## Prerrequisitos (Parte A de la guía)

- Node.js ≥ 18 — en esta máquina: **v26.15.0** ✅
- Google Cloud CLI instalado y autenticado:

```bash
gcloud --version
gcloud auth login                    # Gmail personal del reto
gcloud config set project TU_PROJECT_ID
gcloud auth list                     # la cuenta activa debe llevar el *
gcloud config get-value project      # debe mostrar tu proyecto del reto
```

> ⚠️ **Incidencia Windows detectada en esta máquina (13-dic):** `gcloud` falla
> con «Python was not found» cuando se invoca desde Git Bash, porque el
> `python` del PATH es el *stub* de la Microsoft Store
> (`...\WindowsApps\python.exe`) y tapa al Python real 3.12
> (`C:\Users\roman\AppData\Local\Programs\Python\Python312\python.exe`).
> Arreglo: quitar los alias `python`/`python3` de
> *Configuración → Aplicaciones → Configuración avanzada de aplicaciones →
> Alias de ejecución*, o anteponer la carpeta del Python real al PATH antes
> que `WindowsApps`. En PowerShell, `gcloud.ps1` (el del propio SDK) puede
> funcionar sin tocar nada.

## Seguridad: reglas antes de la primera prueba

1. **Solo lectura** hoy: listar y consultar, nunca desplegar/borrar/crear.
2. **Aprobar comando a comando**: lee el comando `gcloud` exacto que pide el
   agente; si no sabes qué hace, pide que te lo explique antes de aprobar.
3. **Nada de «Aprobar siempre»** (auto-approve) en esta práctica.
4. **Crédito del 13-dic: reclamado y enlazado** a `gdp-event-v2ugjf`
   (`billingEnabled=True`; verificado con `/api/health` OK). Ojo: el crédito
   temporal caduca en ~24 h. Consultar no gasta, pero los despliegues y las
   llamadas a Vertex/Imagen/TTS sí pueden facturar: avisar antes de cualquier
   prueba de gasto y vigilar la facturación en Cloud Console.

## Las 3 pruebas de la guía (Parte B)

1. **«Usa la herramienta de Google Cloud para listar los servicios activos en
   Cloud Run dentro de mi proyecto actual y dime cuál es la URL pública y la
   región de mi app de Santa.»**
   Esperado: servicio `correspondencia-santa`, región `us-central1` y su
   `*.run.app`. Si no aparece, revisa `gcloud config get-value project`.
2. **«Revisa en mi proyecto actual si las APIs
   generativelanguage.googleapis.com y aiplatform.googleapis.com están
   habilitadas. Solo consúltalo, no habilites nada todavía.»**
   Esperado: respuesta ENABLED/desactivada por API (normal que alguna esté
   desactivada si aún no se ha usado en ese proyecto).
3. **«Revisa el estado de la última revisión desplegada de mi servicio en
   Cloud Run y dime si está lista recibiendo tráfico o si reporta algún
   error.»**
   Esperado: revisión Ready y sirviendo el tráfico.

## Solución de problemas

| Problema | Solución |
|---|---|
| Servidor en rojo en el editor | JSON inválido (coma de más) o el editor no hereda el PATH de la terminal: abre el editor desde una terminal donde `node -v` y `gcloud --version` funcionen |
| `npx` no reconocido en Windows | Cambia `"command": "npx"` por `"npx.cmd"` y reinicia el editor (recomendación de la guía). En Claude Code en esta máquina la forma verificada el 13-dic es `"command": "cmd"` + `"/c"` + `"npx"` (ver `.mcp.json`): lanzar `npx` directo falla con `spawn EINVAL` |
| «Python was not found» con gcloud | Ver la incidencia Windows más arriba (alias de la Microsoft Store) |
| Permisos / «Project not found» | `gcloud auth list` y `gcloud config set project TU_PROJECT_ID` con el Gmail del reto |
| El agente responde sin usar MCP | Pídeselo explícito: «Usa el servidor MCP de Google Cloud para consultar mi proyecto…» |

## Más allá del Día 7 (opcional, después de la Clase 3)

Con las cartas ya en Firestore de verdad, la idea original de esta página
sigue siendo válida como fase 2: el *MCP Toolbox for Databases* expondría la
colección `cartas` como herramienta MCP («lista las últimas 5 cartas») desde
un `tools.yaml`. No es lo que pide el Día 7; se retomará solo si hace falta
consultar la base desde el agente.

## Checklist final (Día 7)

- [ ] `node -v` y `gcloud --version` responden correctamente.
- [ ] `gcloud auth list` muestra el Gmail del reto activo y el proyecto correcto.
- [x] Servidor `google-cloud` verificado por *handshake* MCP (`tools/list` → `run_gcloud_command`) y en uso real el 13-dic (equivalente al «verde» en VS Code + Claude Code).
- [x] Pruebas 1, 2 y 3 completadas vía MCP el 13-dic sobre `gdp-event-v2ugjf`, solo en lectura: APIs `generativelanguage` y `aiplatform` ENABLED; revisión `correspondencia-santa-00008-q29` lista al 100 % del tráfico.
- [x] Crédito del 13-dic reclamado y enlazado a `gdp-event-v2ugjf`; servicio responde en `/api/health`.
