<#
.SYNOPSIS
  Configura la clave de Gemini API para el desarrollo local.
.DESCRIPTION
  Pide la GEMINI_API_KEY de forma oculta, la valida contra la Gemini API
  (GET /v1beta/models) y la guarda en .env.local (que esta en .gitignore).
  Si ya existe .env.local, conserva el resto de variables y solo actualiza
  GEMINI_API_KEY y GEMINI_MODEL. La clave nunca se imprime en la consola.
.NOTES
  Uso (desde la raiz del proyecto, en PowerShell):
    powershell -ExecutionPolicy Bypass -File .\scripts\configurar-gemini.ps1
  Despues hay que reiniciar el servidor (Ctrl+C y npm run dev) para que
  Next.js recoja la nueva clave.
#>
param(
  [string]$Model = 'gemini-3.8-flash'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$envFile = Join-Path $root '.env.local'

# Lectura oculta con reintentos: si el pegado no llega como teclas (foco en
# otro sitio, Ctrl+V en consola clasica...), devuelve vacio sin quejarse.
# Aqui se avisa, se reintenta (max. 3), se recorta (Trim) y se confirma SOLO
# la longitud recibida (nunca la clave). Devuelve '' si nadie.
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

$apiKey = Read-SecretValue 'Pega tu GEMINI_API_KEY nueva (no se mostrara)'
if ([string]::IsNullOrWhiteSpace($apiKey)) { throw 'La API key esta vacia tras 3 intentos. Revisa el pegado en la terminal (boton derecho o Ctrl+Shift+V) y relanza el script.' }

# Validar la clave contra la Gemini API antes de escribir nada
try {
  $resp = Invoke-RestMethod -Uri 'https://generativelanguage.googleapis.com/v1beta/models' -Headers @{'x-goog-api-key' = $apiKey} -TimeoutSec 20
  Write-Host "Clave valida para Gemini API. Modelos disponibles: $($resp.models.Count)"
  $modelos = $resp.models | ForEach-Object { $_.name -replace '^models/', '' }
  if ($modelos -contains $Model) {
    Write-Host "Modelo $Model disponible en tu clave."
  } else {
    Write-Host "AVISO: $Model no aparece en tu lista; revisa los modelos disponibles arriba y usa -Model <nombre> si hace falta." -ForegroundColor Yellow
  }
} catch {
  throw "La clave NO funciona en la Gemini API. Usa una clave restringida a Gemini API (no la de Agent Platform). Detalle: $($_.Exception.Message)"
}

# Escribir .env.local conservando el resto de variables existentes
$lineas = @()
if (Test-Path $envFile) {
  $lineas = Get-Content $envFile | Where-Object { $_ -notmatch '^\s*GEMINI_API_KEY\s*=' -and $_ -notmatch '^\s*GEMINI_MODEL\s*=' }
}
$lineas += "GEMINI_API_KEY=$apiKey"
$lineas += "GEMINI_MODEL=$Model"
$lineas | Set-Content -Path $envFile -Encoding Ascii

$apiKey = $null
Write-Host "`nConfigurado en: $envFile" -ForegroundColor Green
Write-Host "Siguiente paso: para el servidor actual con Ctrl+C y vuelve a arrancar:"
Write-Host "  npm run dev"
Write-Host "Comprueba en http://localhost:3000/api/health -> geminiConfigurado: true"
