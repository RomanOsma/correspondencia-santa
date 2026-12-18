<#
.SYNOPSIS
  Preparacion interactiva de un dia nuevo del reto (credito diario de 24 h):
  pregunta por consola proyecto, region, cuenta de facturacion y opciones,
  enlaza la facturacion, activa las APIs, comprueba Firestore/Cloud Run y,
  opcionalmente, actualiza la clave de Gemini en Secret Manager y despliega.
.DESCRIPTION
  - Las claves se piden ocultas y se guardan en Secret Manager; nunca se
    imprimen ni quedan en ficheros (temporales borrados al terminar).
  - No crea proyectos nuevos: reutiliza el proyecto dado y le cambia la
    facturacion a la cuenta temporal del dia (los recursos de ayer quedan).
  - Si te saltas las preguntas con parametros, no pregunta por ellos.
.NOTES
  Uso (PowerShell, dentro del repo):
    .\scripts\configurar-dia.ps1
    .\scripts\configurar-dia.ps1 -ProjectId gdp-event-v2ugjf -BillingAccount 017F08-E5DECF-07DCEF
  Requiere gcloud instalado y sesion iniciada (gcloud auth login).
#>
param(
  [string]$ProjectId = 'gdp-event-v2ugjf',
  [string]$Region = 'us-central1',
  [string]$Service = 'correspondencia-santa',
  [string]$BillingAccount = ''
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
# teclas (foco en otro sitio, Ctrl+V en consola clasica...), devuelve vacio
# sin quejarse. Aqui se avisa, se reintenta (max. 3), se recorta (Trim) y se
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

function Read-Default {
  param([string]$Prompt, [string]$Default)
  if ([string]::IsNullOrWhiteSpace($Default)) {
    return (Read-Host $Prompt).Trim()
  }
  $r = (Read-Host "$Prompt [$Default]").Trim()
  if ([string]::IsNullOrWhiteSpace($r)) { return $Default }
  return $r
}

function Confirm {
  param([string]$Prompt, [bool]$DefaultSi)
  $def = if ($DefaultSi) { 'S' } else { 'N' }
  $r = (Read-Host "$Prompt [s/N def: $def]").Trim().ToLower()
  if ($r -eq '') { return $DefaultSi }
  return ($r -eq 's' -or $r -eq 'si' -or $r -eq 'y' -or $r -eq 'yes')
}

function Set-SecretFromPlain {
  param([string]$Nombre, [string]$Valor, [string]$Proyecto)
  $tmp = Join-Path $env:TEMP "santa-$Nombre.tmp"
  try {
    Set-Content -Path $tmp -Value $Valor -NoNewline -Encoding Ascii
    $prev = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    gcloud secrets describe $Nombre --project=$Proyecto *> $null
    $existe = ($LASTEXITCODE -eq 0)
    $ErrorActionPreference = $prev
    if (-not $existe) {
      Invoke-Gcloud -Paso "Creando el secreto $Nombre" -Argumentos @(
        'secrets', 'create', $Nombre, "--project=$Proyecto", '--replication-policy=automatic'
      )
    }
    Invoke-Gcloud -Paso "Guardando $Nombre en Secret Manager" -Argumentos @(
      'secrets', 'versions', 'add', $Nombre, "--data-file=$tmp", "--project=$Proyecto"
    )
  } finally {
    Remove-Item $tmp -ErrorAction SilentlyContinue
  }
}

if (-not (Get-Command gcloud -ErrorAction SilentlyContinue)) {
  throw 'No se encuentra gcloud. Instala Google Cloud CLI e inicia sesion con: gcloud auth login'
}

Write-Host "`n=== Configuracion del dia (La Correspondencia de Santa) ===" -ForegroundColor Green
try { Write-Host "Node: $(node -v 2>$null) | gcloud: $((gcloud --version 2>$null | Select-Object -First 1))" } catch { Write-Host "Aviso: no se pudo leer version de node/gcloud" }

# 1) Proyecto y region (con valores por defecto de la version experimental)
$ProjectId = Read-Default 'ID del proyecto Google Cloud' $ProjectId
$Region = Read-Default 'Region de Cloud Run' $Region
$Service = Read-Default 'Nombre del servicio Cloud Run' $Service
$gcloudProject = gcloud config get-value project 2>$null
Write-Host "Proyecto activo en gcloud: $gcloudProject -> se fijara $ProjectId"
Invoke-Gcloud -Paso "Fijando proyecto activo: $ProjectId" -Argumentos @('config', 'set', 'project', $ProjectId)

# 2) Cuenta de facturacion del dia: lista las abiertas y deja elegir o pegar
$fact = gcloud billing projects describe $ProjectId --format="value(billingEnabled)" 2>$null
$factAccount = gcloud billing projects describe $ProjectId --format="value(billingAccountName)" 2>$null
Write-Host "`nFacturacion actual en $ProjectId : habilitada=$fact cuenta=$factAccount"

if ([string]::IsNullOrWhiteSpace($BillingAccount)) {
  Write-Host "`nCuentas de facturacion ABIERTAS a tu nombre:"
  $prev = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  $cuentas = gcloud billing accounts list --filter='open=true' --format='value(name,displayName)' 2>$null
  $ErrorActionPreference = $prev
  $lista = @()
  if ($cuentas) {
    $i = 1
    foreach ($linea in @($cuentas)) {
      if ([string]::IsNullOrWhiteSpace([string]$linea)) { continue }
      $partes = ([string]$linea -split "`t")
      $id = ($partes[0] -replace '^billingAccounts/', '').Trim()
      $nombre = if ($partes.Count -gt 1) { $partes[1].Trim() } else { '' }
      Write-Host "  $i) $id  $nombre"
      $lista += $id
      $i++
    }
  }
  if ($lista.Count -eq 0) { Write-Host "  (no se pudo listar; pega el ID manualmente)" }
  $eleccion = Read-Default 'Elige numero de cuenta o pega el ID de facturacion de hoy' ''
  if ($eleccion -match '^\d+$' -and [int]$eleccion -ge 1 -and [int]$eleccion -le $lista.Count) {
    $BillingAccount = $lista[[int]$eleccion - 1]
  } else {
    $BillingAccount = $eleccion
  }
}
$BillingAccount = ($BillingAccount -replace '^billingAccounts/', '').Trim()
if ($BillingAccount -notmatch '^[0-9A-Fa-f]{6}-[0-9A-Fa-f]{6}-[0-9A-Fa-f]{6}$') {
  throw "ID de facturacion no valido: '$BillingAccount' (formato esperado: XXXXXX-XXXXXX-XXXXXX)"
}
Write-Host "Cuenta de facturacion elegida: $BillingAccount"

$debeEnlazar = ($fact -ne 'true') -or ($factAccount -ne "billingAccounts/$BillingAccount")
if ($debeEnlazar -and (Confirm "Enlazar $BillingAccount a $ProjectId ahora?" $true)) {
  Invoke-Gcloud -Paso "Enlazando facturacion nueva a $ProjectId" -Argumentos @(
    'billing', 'projects', 'link', $ProjectId, "--billing-account=$BillingAccount"
  )
  for ($intento = 1; $intento -le 6; $intento++) {
    $fact = gcloud billing projects describe $ProjectId --format="value(billingEnabled)" 2>$null
    Write-Host "  billingEnabled=$fact (intento $intento/6)"
    if ($fact -eq 'true') { break }
    Start-Sleep -Seconds 10
  }
  if ($fact -ne 'true') {
    throw 'La facturacion sigue sin habilitarse tras enlazar. Espera 1-2 min y reintenta, o revisa permisos (Billing Account Manager) en la cuenta nueva.'
  }
} elseif ($fact -eq 'true') {
  Write-Host "Facturacion ya habilitada; no se toca."
} else {
  throw 'Sin facturacion habilitada no se puede continuar (desplegar gastaria o fallaria).'
}

# 3) APIs necesarias (activar es gratuito; solo se cobra al usarlas)
if (Confirm 'Activar/confirmar APIs (Run, Build, Artifact Registry, Firestore, Secret Manager, Vertex, Gemini)?' $true) {
  Invoke-Gcloud -Paso 'Activando APIs' -Argumentos @(
    'services', 'enable',
    'run.googleapis.com', 'cloudbuild.googleapis.com', 'artifactregistry.googleapis.com',
    'firestore.googleapis.com', 'secretmanager.googleapis.com',
    'aiplatform.googleapis.com', 'generativelanguage.googleapis.com',
    "--project=$ProjectId"
  )
}

# 4) Comprobar Firestore y servicio (sin crear nada)
Write-Host "`n==> Comprobando Firestore (base default)..." -ForegroundColor Cyan
$prev = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
gcloud firestore databases describe --database='(default)' --project=$ProjectId *> $null
$fsOk = ($LASTEXITCODE -eq 0)
$ErrorActionPreference = $prev
Write-Host "Firestore existe: $fsOk"

$url = $null
Write-Host "`n==> Comprobando servicio $Service en $Region..." -ForegroundColor Cyan
$prev = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
$url = gcloud run services describe $Service --project=$ProjectId --region=$Region --format="value(status.url)" 2>$null
$ErrorActionPreference = $prev
if (-not [string]::IsNullOrWhiteSpace($url)) {
  Write-Host "URL publica: $url"
  for ($intento = 1; $intento -le 3; $intento++) {
    try {
      $health = Invoke-RestMethod -Uri "$url/api/health" -TimeoutSec 30
      Write-Host "Health OK: ok=$($health.ok) geminiConfigurado=$($health.geminiConfigurado) persistencia=$($health.persistencia)"
      break
    } catch {
      Write-Host "  health intento $intento fallido (puede propagar la facturacion): $($_.Exception.Message)"
      Start-Sleep -Seconds 10
    }
  }
} else {
  Write-Host "El servicio aun no existe en este proyecto (se crearia al desplegar)."
}

# 5) Clave de Gemini opcional -> Secret Manager (oculta, validada antes)
if (Confirm 'Actualizar AHORA la clave de Gemini API en Secret Manager (se pide oculta)?' $false) {
  $apiKey = Read-SecretValue 'Pega tu GEMINI_API_KEY (no se mostrara)'
  if (-not [string]::IsNullOrWhiteSpace($apiKey)) {
    try {
      $resp = Invoke-RestMethod -Uri 'https://generativelanguage.googleapis.com/v1beta/models' -Headers @{'x-goog-api-key' = $apiKey} -TimeoutSec 20
      Write-Host "Clave valida para Gemini API. Modelos: $($resp.models.Count)"
    } catch {
      throw "La clave NO funciona en la Gemini API. Detalle: $($_.Exception.Message)"
    }
    try { Set-SecretFromPlain -Nombre 'gemini-api-key' -Valor $apiKey -Proyecto $ProjectId }
    finally { $apiKey = $null }
  }
}

# 6) Despliegue opcional reutilizando el script existente
if (Confirm 'Desplegar ahora con desplegar-hoy.ps1 (crea/actualiza el servicio; pedira la clave otra vez y generara ADMIN_TOKEN nuevo)?' $false) {
  & (Join-Path $PSScriptRoot 'desplegar-hoy.ps1') -ProjectId $ProjectId -Region $Region -Service $Service
}

Write-Host "`n=== Resumen del dia ===" -ForegroundColor Green
Write-Host "Proyecto: $ProjectId | Region: $Region | Servicio: $Service"
Write-Host "Facturacion: $BillingAccount (habilitada)"
Write-Host "Firestore existe: $fsOk"
if ($url) { Write-Host "URL: $url" }
Write-Host "Listo. Comprueba $url/api/health si desplegaste o si la facturacion acaba de propagar."
