# Publica una version nueva de Mi fondo en GitHub (repositorio publico "mi-fondo").
# Necesita: Git y GitHub CLI instalados, y haber iniciado sesion con "gh auth login".
# Uso:  powershell -ExecutionPolicy Bypass -File herramientas\publicar.ps1 -Version 2.0.1 -Notas "Que cambio"
param(
    [Parameter(Mandatory)][string]$Version,
    [string]$Notas = 'Mejoras y arreglos.'
)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $raiz
if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw 'La version se escribe asi: 2.0.1' }
foreach ($p in 'git', 'gh') { if (-not (Get-Command $p -ErrorAction SilentlyContinue)) { throw "Falta $p. Mira los pasos en LEEME-PUBLICAR.txt" } }
$ErrorActionPreference = 'Continue'
& gh auth status 2>$null | Out-Null
$ErrorActionPreference = 'Stop'
if ($LASTEXITCODE) { throw 'No has iniciado sesion en GitHub. Escribe: gh auth login' }
$usuario = (& gh api user --jq .login).Trim()
$repo = "$usuario/mi-fondo"

# 1. Compila y firma (incluye la revision de privacidad)
& (Join-Path $PSScriptRoot 'compilar.ps1') -Version $Version -Repositorio $repo
$exe = Join-Path $raiz 'salida\Instalar-Mi-fondo.exe'

# 2. El repositorio (la primera vez se crea, publico)
if (-not (Test-Path -LiteralPath (Join-Path $raiz '.git'))) {
    & git init -b main | Out-Null
}
$ErrorActionPreference = 'Continue'
& gh repo view $repo 2>$null | Out-Null
$existe = -not $LASTEXITCODE
# git y gh escriben avisos normales por la salida de errores: desde aqui se mira solo si terminaron bien
& git add -A
if ($LASTEXITCODE) { throw 'git add fallo' }
& git -c user.name="$usuario" -c user.email="$usuario@users.noreply.github.com" commit -m "Mi fondo $Version" | Out-Null
if ($LASTEXITCODE) { throw 'No se pudo guardar el cambio en git' }
if (-not $existe) {
    & gh repo create $repo --public --source . --remote origin --description 'Fondo de pantalla interactivo para Windows (Lively Wallpaper)' --push
    if ($LASTEXITCODE) { throw 'No se pudo crear el repositorio' }
} else {
    if (-not (& git remote)) { & git remote add origin "https://github.com/$repo.git" }
    & git push -u origin main
    if ($LASTEXITCODE) { throw 'No se pudo subir el codigo' }
}

# 3. La version, con el instalador y su firma
# Las notas van en un archivo: con comillas dentro, pasarlas directo se rompe en PowerShell 5
$archivoNotas = Join-Path $env:TEMP "mi-fondo-notas-$Version.md"
[IO.File]::WriteAllText($archivoNotas, $Notas, (New-Object Text.UTF8Encoding $false))
& gh release create "v$Version" $exe "$exe.firma" --repo $repo --title "Mi fondo $Version" --notes-file $archivoNotas
Remove-Item -LiteralPath $archivoNotas -ErrorAction SilentlyContinue
if ($LASTEXITCODE) { throw 'No se pudo crear la version en GitHub' }
Write-Host ''
Write-Host "Publicado: https://github.com/$repo/releases/tag/v$Version" -ForegroundColor Green
Write-Host 'Las laptops con Mi fondo lo veran en menos de un dia (o con "Buscar actualizaciones").'
