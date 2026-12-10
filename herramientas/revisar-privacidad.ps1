# Busca datos personales antes de compilar o publicar. Sale con codigo 1 si encuentra algo.
# Mira todo lo que iria al repositorio y al instalador (no mira "datos", ni la llave, ni "salida").
param([string[]]$Extra = @())
$raiz = Split-Path -Parent $PSScriptRoot
# Las palabras personales NO se escriben aqui (este archivo es publico): estan en un archivo privado
# junto a la llave de firma.
$privadas = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Mi fondo - LLAVE DE FIRMA (no compartir)\palabras-privadas.txt'
$personales = @(if (Test-Path -LiteralPath $privadas) { Get-Content -LiteralPath $privadas -Encoding UTF8 | Where-Object { $_ -and -not $_.StartsWith('#') } | ForEach-Object { '(?i)' + [regex]::Escape($_.Trim()) } })
if (-not $personales.Count) { Write-Host "Aviso: no encuentro $privadas (solo se buscan rutas y llaves)." -ForegroundColor Yellow }
$buscar = @('(?i)C:\\\\Users\\\\[A-Za-z]', '(?i)C:\\Users\\[A-Za-z]', '(?i)C:/Users/[A-Za-z]', 'BEGIN RSA PRIVATE', '<P>[A-Za-z0-9+/]', '<D>[A-Za-z0-9+/]') + $personales + $Extra
$fuera = '\\(datos|salida|\.git|entorno|__pycache__)\\'
$archivos = Get-ChildItem -LiteralPath $raiz -Recurse -File | Where-Object { $_.FullName -notmatch $fuera -and $_.FullName -ne $PSCommandPath -and $_.Extension -match '^\.(js|ps1|cs|css|html|txt|md|json|iss|py|manifest|gitignore)$' }
$hallado = 0
foreach ($a in $archivos) {
    $t = [IO.File]::ReadAllText($a.FullName)
    foreach ($b in $buscar) {
        foreach ($m in [regex]::Matches($t, $b)) {
            $linea = ($t.Substring(0, $m.Index) -split "`n").Count
            Write-Host "  $($a.FullName.Substring($raiz.Length + 1)):$linea  contiene '$($m.Value)'" -ForegroundColor Yellow
            $hallado++
        }
    }
}
# Fotos que no deberian estar
$fotos = Get-ChildItem -LiteralPath $raiz -Recurse -File | Where-Object { $_.FullName -notmatch $fuera -and $_.Extension -match '^\.(jpe?g|png|webp|jfif|heic|avif|gif|bmp)$' }
$permitidas = '\\mi-fondo\\sistema\\(incluidos\\|miniatura\.jpg)|\\docs\\'
foreach ($f in $fotos | Where-Object { $_.FullName -notmatch $permitidas }) { Write-Host "  imagen fuera de lo publico: $($f.FullName.Substring($raiz.Length + 1))" -ForegroundColor Yellow; $hallado++ }
if ($hallado) { Write-Host "Revision de privacidad: $hallado avisos." -ForegroundColor Red; exit 1 }
Write-Host 'Revision de privacidad: nada personal encontrado.' -ForegroundColor Green
exit 0
