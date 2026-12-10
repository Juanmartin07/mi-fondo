# Compila Mi fondo y crea el instalador FIRMADO. No publica nada.
# Uso:  powershell -ExecutionPolicy Bypass -File herramientas\compilar.ps1 [-Version 2.0.1] [-Repositorio usuario/mi-fondo]
# Resultado: salida\Instalar-Mi-fondo.exe y salida\Instalar-Mi-fondo.exe.firma
param([string]$Version, [string]$Repositorio)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$programa = Join-Path $raiz 'mi-fondo'
$llave = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Mi fondo - LLAVE DE FIRMA (no compartir)\llave-privada.xml'
if (-not (Test-Path -LiteralPath $llave)) { throw "No encuentro la llave de firma en: $llave" }
$sinBom = New-Object Text.UTF8Encoding $false

if ($Version) {
    if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw 'La version se escribe asi: 2.0.1' }
    [IO.File]::WriteAllText((Join-Path $programa 'version.txt'), $Version, $sinBom)
}
$Version = [IO.File]::ReadAllText((Join-Path $programa 'version.txt')).Trim()
if ($Repositorio) {
    if ($Repositorio -notmatch '^[A-Za-z0-9-]+/mi-fondo$') { throw 'El repositorio se escribe asi: usuario/mi-fondo' }
    [IO.File]::WriteAllText((Join-Path $programa 'sistema\actualizacion.json'), "{`"repositorio`": `"$Repositorio`"}", $sinBom)
}

# La llave publica del programa tiene que ser la pareja de la privada
$rsa = New-Object Security.Cryptography.RSACryptoServiceProvider
$rsa.FromXmlString([IO.File]::ReadAllText($llave))
$publica = $rsa.ToXmlString($false)
if (-not ([IO.File]::ReadAllText((Join-Path $programa 'sistema\actualizar.ps1'))).Contains($publica)) { throw 'La llave publica de sistema\actualizar.ps1 no coincide con tu llave privada.' }

& (Join-Path $PSScriptRoot 'revisar-privacidad.ps1')
if ($LASTEXITCODE) { throw 'La revision de privacidad encontro algo: no compilo.' }

Write-Host "Compilando el icono de la bandeja..."
& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $raiz 'bandeja\compilar.ps1') | Out-Null
if ($LASTEXITCODE) { throw 'No compilo Mi fondo.exe' }

$iscc = @("$env:LOCALAPPDATA\Programs\Inno Setup 7\ISCC.exe", "${env:ProgramFiles(x86)}\Inno Setup 7\ISCC.exe", "$env:ProgramFiles\Inno Setup 7\ISCC.exe") | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $iscc) { throw 'Falta Inno Setup 7 (https://jrsoftware.org/isdl.php).' }
$salida = Join-Path $raiz 'salida'
$null = New-Item -ItemType Directory -Force $salida
Write-Host "Creando el instalador $Version..."
& $iscc /Q "/O$salida" (Join-Path $raiz 'instalador\instalador.iss')
if ($LASTEXITCODE) { throw 'Inno Setup no pudo crear el instalador.' }

$exe = Join-Path $salida 'Instalar-Mi-fondo.exe'
$firma = [Convert]::ToBase64String($rsa.SignData([IO.File]::ReadAllBytes($exe), 'SHA256'))
[IO.File]::WriteAllText("$exe.firma", $firma, $sinBom)
$hash = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash
Write-Host "Listo: $exe ($([int]((Get-Item $exe).Length / 1KB)) KB)  SHA256 $hash"
