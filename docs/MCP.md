# Guía MCP (Clase del Domingo 13) — preparación

> Estado: plantilla de preparación. La guía oficial del curso («Configura el MCP de Google Cloud con tus agentes») se publica el Domingo 13, así que aquí dejo la estructura lista para seguirla sin improvisar.

## Idea

MCP (Model Context Protocol) permite que tus agentes (Antigravity, Claude,
etc.) llamen a herramientas reales de Google Cloud. En este proyecto la
herramienta útil es consultar/crear documentos en la base de datos de cartas
(Firestore) sin salir del editor.

## Camino recomendado: MCP Toolbox for Databases

Google publica el *MCP Toolbox for Databases*: un servidor que expone tus
bases de datos como herramientas MCP.

1. Crea el fichero `tools.yaml` junto a este README (plantilla abajo).
2. Arranca el servidor del toolbox apuntando a ese fichero.
3. Registra el servidor en tu cliente MCP (Antigravity/Claude) como servidor
   `stdio`/HTTP según la guía de la clase.
4. Prueba desde el agente: «lista las últimas 5 cartas guardadas».

### Plantilla de `tools.yaml` (Firestore, orientativa)

```yaml
sources:
  santa-firestore:
    kind: firestore
    project: TU_PROJECT_ID
    database: (default)

tools:
  listar-cartas:
    kind: firestore-list-documents
    source: santa-firestore
    path: cartas
    description: Lista los documentos de la colección de cartas de Santa
```

> Ajusta `kind` y campos a la sintaxis que fije la guía oficial del Domingo 13;
> la estructura (una *source* Firestore + una *tool* de listado) es la que usa
> el toolbox.

## Ejemplo de configuración MCP para el cliente (borrador)

```json
{
  "mcpServers": {
    "santa-firestore": {
      "command": "toolbox",
      "args": ["--config", "./tools.yaml"]
    }
  }
}
```

## Cuándo hacerlo

Después de la Clase 3 (Jueves 17), porque MCP solo tiene sentido cuando ya
existen cartas guardadas en Firestore de verdad. Antes de eso, la lista de
cartas se puede consultar con nuestro propio endpoint:

```bash
curl -H "x-admin-token: TU_TOKEN" https://TU-URL/api/cartas?limite=5
```
