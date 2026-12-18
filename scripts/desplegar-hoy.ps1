<#
.SYNOPSIS
  Despliega la version final de La Correspondencia de Santa en Google Cloud Run
  con Gemini (Clase 2) y Firestore (Clase 3) activados.
.DESCRIPTION
  - Proyecto del dia: gdp-event-n54flx (creditos del evento, 24 h).
  - La API key se pide oculta y se guarda en Secret Manager. Nunca va en el codigo.
  - Crea Firestore si no existe, da permisos a la cuenta de servicio y despliega.
.NOTES
  Uso (desde VS Code, terminal PowerShell, dentro de correspondencia-santa-final):
    .\scripts\desplegar-hoy.ps1
  Requiere Google Cloud CLI instalado y con sesion iniciada (gcloud auth login).
#>
param(
  [string]$ProjectId = 'gdp-event-n54flx',
  [string]$Region = 'us-central1',
  [string]$Service = 'correspondencia-santa',
  # Experimento de gasto (rama experimento/gasto-pro): por defecto se fuerza
  # Vertex AI/ADC primero, con el modelo Pro, respuesta larga y tope alto.
  # Para la ruta clasica con API key: -UsarVertex 0 -Modelo gemini-3.8-flash -MaxOutputTokens 500 -RespuestaLarga 0
  [string]$Modelo = 'gemini-3.1-pro-preview',
  [string]$UsarVertex = '1',
  [int]$MaxOutputTokens = 4096,
  [string]$RespuestaLarga = '1',
  # Correo extendido opcional (SendGrid): remitente verificado. Si se pasa,
  # el script pedira la clave oculta y la guardara como secreto. Sin este
  # parametro no se envia ningun correo (la extendida se ve en pantalla).
  [string]$SendGridFrom = ''
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

function Invoke-Gcloud {
  param([string[]]$Argumentos, [string]$Paso)
  Write-Host "`n==> $Paso" -ForegroundColor Cyan
  & gcloud @Argumentos
  if ($LASTEXITCODE -ne 0) { throw "Fallo el paso: $Paso" }
}

# Lectura oculta de una clave con reintentos: si el pegado no llega como
# teclas (foco en otro sitio, Ctrl+V en consola clasica...), Read-Host -AsSecureString
# devuelve vacio sin quejarse. Aqui se avisa, se reintenta (max. 3) y se
# confirma SOLO la longitud recibida (nunca la clave). Devuelve '' si nadie.
function Read-SecretValue {
  param([string]$Prompt, [int]$Intentos = 3)
  for ($i = 1; $i -le $Intentos; $i++) {
    $secure = Read-Host $Prompt -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try { $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
    if ($null -eq $plain) { $plain = '' }
    $plain = $plain.Trim()
    if ($plain.Length -gt 0) {
      Write-Host "Clave recibida: $($plain.Length) caracteres (oculta)."
      return $plain
    }
    Write-Host "AVISO: no ha llegado ninguna clave (0 caracteres). Haz clic en esta terminal y pega con el boton derecho del raton o Ctrl+Shift+V, o escribela a mano. Intento $i de $Intentos." -ForegroundColor Yellow
  }
  return ''
}

if (-not (Get-Command gcloud -ErrorAction SilentlyContinue)) {
  throw 'No se encuentra gcloud. Instala Google Cloud CLI e inicia sesion con: gcloud auth login'
}

Write-Host "Proyecto: $ProjectId | Region: $Region | Servicio: $Service" -ForegroundColor Green

# 1) Comprobar facturacion del proyecto
Write-Host "`n==> Comprobando facturacion..." -ForegroundColor Cyan
$fact = gcloud billing projects describe $ProjectId --format="value(billingEnabled)" 2>$null
Write-Host "Facturacion habilitada: $fact"
if ($fact -ne 'true') {
  throw "La facturacion no esta habilitada en $ProjectId. Revisa que los creditos del dia esten aplicados."
}

# 2) Activar APIs necesarias
Invoke-Gcloud -Paso 'Activando APIs (Run, Build, Artifact Registry, Firestore, Secret Manager, IA)' -Argumentos @(
  'services', 'enable',
  'run.googleapis.com', 'cloudbuild.googleapis.com', 'artifactregistry.googleapis.com',
  'firestore.googleapis.com', 'secretmanager.googleapis.com',
  'aiplatform.googleapis.com', 'generativelanguage.googleapis.com',
  "--project=$ProjectId"
)

# 3) Firestore (Clase 3): crear la base si no existe
Write-Host "`n==> Comprobando Firestore..." -ForegroundColor Cyan
# OJO: con $ErrorActionPreference='Stop', que gcloud escriba en stderr
# (el NOT_FOUND esperado) cortaría el script. Se comprueba sin cortar.
$prevEAP = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
gcloud firestore databases describe --database="(default)" --project=$ProjectId *> $null
$firestoreExiste = ($LASTEXITCODE -eq 0)
$ErrorActionPreference = $prevEAP
if (-not $firestoreExiste) {
  Invoke-Gcloud -Paso 'Creando la base de datos Firestore' -Argumentos @(
    'firestore', 'databases', 'create', '--database=(default)',
    "--location=$Region", '--type=firestore-native', "--project=$ProjectId"
  )
} else {
  Write-Host 'Firestore ya existe en este proyecto.'
}

# 4) API key de Gemini -> Secret Manager (oculta, nunca al codigo)
$apiKey = Read-SecretValue 'Pega tu GEMINI_API_KEY nueva (no se mostrara)'
if ([string]::IsNullOrWhiteSpace($apiKey)) { throw 'La API key esta vacia tras 3 intentos. Revisa el pegado en la terminal (boton derecho o Ctrl+Shift+V) y relanza el script.' }

# Validar que la clave sirve para la Gemini API (no la de Agent Platform)
try {
  $resp = Invoke-RestMethod -Uri 'https://generativelanguage.googleapis.com/v1beta/models' -Headers @{'x-goog-api-key' = $apiKey} -TimeoutSec 20
  Write-Host "Clave valida para Gemini API. Modelos disponibles: $($resp.models.Count)"
} catch {
  throw "La clave NO funciona en la Gemini API. Usa la fila 'Gemini API Key' (no 'Clave de API 2' / Agent Platform). Detalle: $($_.Exception.Message)"
}

$tmpKey = Join-Path $env:TEMP 'santa-gemini-key.tmp'
try {
  Set-Content -Path $tmpKey -Value $apiKey -NoNewline -Encoding Ascii
  $ErrorActionPreference = 'Continue'
  gcloud secrets describe gemini-api-key --project=$ProjectId *> $null
  $secretoExiste = ($LASTEXITCODE -eq 0)
  $ErrorActionPreference = 'Stop'
  if (-not $secretoExiste) {
    Invoke-Gcloud -Paso 'Creando el secreto gemini-api-key' -Argumentos @(
      'secrets', 'create', 'gemini-api-key', "--project=$ProjectId", '--replication-policy=automatic'
    )
  }
  Invoke-Gcloud -Paso 'Guardando la API key en Secret Manager' -Argumentos @(
    'secrets', 'versions', 'add', 'gemini-api-key', "--data-file=$tmpKey", "--project=$ProjectId"
  )
} finally {
  Remove-Item $tmpKey -ErrorAction SilentlyContinue
  $apiKey = $null
}

# 4b) SendGrid opcional -> Secret Manager (oculta). Solo si -SendGridFrom.
$sendGridSecretArg = $null
if (-not [string]::IsNullOrWhiteSpace($SendGridFrom)) {
  $sendGridKey = Read-SecretValue 'Pega tu SENDGRID_API_KEY (no se mostrara)'
  if (-not [string]::IsNullOrWhiteSpace($sendGridKey)) {
    $tmpSendGrid = Join-Path $env:TEMP 'santa-sendgrid-key.tmp'
    try {
      Set-Content -Path $tmpSendGrid -Value $sendGridKey -NoNewline -Encoding Ascii
      $ErrorActionPreference = 'Continue'
      gcloud secrets describe sendgrid-api-key --project=$ProjectId *> $null
      $secretoSgExiste = ($LASTEXITCODE -eq 0)
      $ErrorActionPreference = 'Stop'
      if (-not $secretoSgExiste) {
        Invoke-Gcloud -Paso 'Creando el secreto sendgrid-api-key' -Argumentos @(
          'secrets', 'create', 'sendgrid-api-key', "--project=$ProjectId", '--replication-policy=automatic'
        )
      }
      Invoke-Gcloud -Paso 'Guardando la clave de SendGrid en Secret Manager' -Argumentos @(
        'secrets', 'versions', 'add', 'sendgrid-api-key', "--data-file=$tmpSendGrid", "--project=$ProjectId"
      )
      $sendGridSecretArg = 'SENDGRID_API_KEY=sendgrid-api-key:latest'
    } finally {
      Remove-Item $tmpSendGrid -ErrorAction SilentlyContinue
      $sendGridKey = $null
    }
  } else {
    Write-Host "AVISO: SendGrid omitido en este despliegue (sin clave tras 3 intentos). El correo extendido no se enviara hasta que haya clave y remitente configurados." -ForegroundColor Yellow
  }
}

# 5) Permisos para la cuenta de servicio de Cloud Run
$numeroProyecto = gcloud projects describe $ProjectId --format="value(projectNumber)"
$cuentaServicio = "$numeroProyecto-compute@developer.gserviceaccount.com"
foreach ($rol in @('roles/secretmanager.secretAccessor', 'roles/datastore.user', 'roles/aiplatform.user')) {
  Invoke-Gcloud -Paso "Permiso $rol" -Argumentos @(
    'projects', 'add-iam-policy-binding', $ProjectId,
    "--member=serviceAccount:$cuentaServicio", "--role=$rol", '--condition=None'
  )
}

# 6) Token de administracion para /api/cartas y /admin/cartas
$adminToken = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N').Substring(0, 16)

# 7) Despliegue en Cloud Run (escala a cero: capa gratuita)
# OJO: --set-env-vars con una cadena gigante "CLAVE=valor,CLAVE=valor" se
# rompe en PowerShell 5.1 ("Bad syntax for dict arg") si un valor trae @,
# comas o comillas. Por eso las variables van en un fichero JSON temporal
# (--env-vars-file), que gcloud lee tal cual y se borra al terminar.
$envMap = [ordered]@{
  USE_FIRESTORE = '1'
  GOOGLE_CLOUD_PROJECT = $ProjectId
  FIRESTORE_COLLECTION = 'cartas'
  ADMIN_TOKEN = $adminToken
  GEMINI_MODEL = $Modelo
  SANTA_USAR_VERTEX = $UsarVertex
  GEMINI_MAX_OUTPUT_TOKENS = "$MaxOutputTokens"
  SANTA_RESPUESTA_LARGA = $RespuestaLarga
}
$secretVars = 'GEMINI_API_KEY=gemini-api-key:latest'
if ($sendGridSecretArg) {
  $envMap['SENDGRID_FROM'] = $SendGridFrom
  $secretVars += ",$sendGridSecretArg"
}
$tmpEnvFile = Join-Path $env:TEMP 'santa-env-vars.json'
[System.IO.File]::WriteAllText($tmpEnvFile, ($envMap | ConvertTo-Json), (New-Object System.Text.UTF8Encoding $false))
try {
  Invoke-Gcloud -Paso 'Desplegando en Cloud Run (puede tardar unos minutos)' -Argumentos @(
    'run', 'deploy', $Service,
    "--project=$ProjectId", "--region=$Region", '--source=.',
    '--allow-unauthenticated', '--min-instances=0', '--max-instances=2',
    '--cpu=1', '--memory=512Mi',
    '--env-vars-file', $tmpEnvFile,
    '--set-secrets', $secretVars
  )
} finally {
  Remove-Item $tmpEnvFile -ErrorAction SilentlyContinue
}

$url = gcloud run services describe $Service --project=$ProjectId --region=$Region --format="value(status.url)"
Write-Host "`nDesplegado. URL publica: $url" -ForegroundColor Green
Write-Host "ADMIN_TOKEN (guardalo, solo se muestra ahora): $adminToken" -ForegroundColor Yellow
Write-Host "Comprueba: $url/api/health debe decir geminiConfigurado=true y persistencia=firestore"
Write-Host "Formulario Dia 5: ID de proyecto = $ProjectId | URL = $url"
