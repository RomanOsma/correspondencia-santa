# Claude Code — La Correspondencia de Santa

@AGENTS.md

## Específico de Claude Code en este repo

- **Editor real del usuario:** VS Code + Claude Code, configurado fuera de
  este repo (su clave/modelo vive en la configuración personal de Claude,
  no en este proyecto). Nunca leas, imprimas ni guardes ese token.
- El servidor MCP **`google-cloud`** está registrado en `.mcp.json`
  (forma Windows `cmd /c npx -y @google-cloud/gcloud-mcp`, verificada por
  *handshake* el 13-dic-2026; expone la herramienta `run_gcloud_command`)
  y en `.vscode/mcp.json` para el panel nativo de VS Code. Tras crearlos,
  hay que abrir una **sesión nueva** de Claude Code para que carguen;
  se comprueba con `/mcp`.
- Uso por defecto del MCP: **solo lectura** y aprobación comando a comando,
  siguiendo [docs/MCP.md](docs/MCP.md). Recordatorio de la guía del Día 7:
  nada de «aprobar siempre» para operaciones de escritura.
- Shell principal en Windows: **PowerShell** (los scripts `.ps1` del repo
  están pensados para ella). En Git Bash, `gcloud` puede fallar por el
  *stub* de Python de la Microsoft Store; ver docs/MCP.md.
- Los resúmenes de sesión y preferencias persistentes del usuario viven en
  su memoria de Claude fuera del repo: si hay que recordar algo sensible
  (claves, tokens), **no se guarda**; se guarda solo dónde está custodiado.
