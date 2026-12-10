# Prepara el recortador: crea un Python propio dentro de la carpeta "recortador" (no toca el
# de la laptop), instala lo que necesita y descarga los dos modelos. Se hace una sola vez.
# Lo lanza el ayudante (Ajustes > Profundidad), escondido; va apuntando en -Estado por donde va.
param([string]$Estado)
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$aqui = Join-Path (Split-Path -Parent $PSScriptRoot) 'recortador'
$entorno = Join-Path $aqui 'entorno'
$listo = Join-Path $aqui 'listo.txt'
$modelos = @(
    @{ archivo = 'birefnet-lite.onnx'; megas = 214; sha = '5600024376F572A557870A5EB0AFB1E5961636BEF4E1E22132025467D0F03333'
       url = 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx' }
    @{ archivo = 'skyseg.onnx'; megas = 168; sha = 'AB9C34C64C3D821220A2886A4A06DA4642FFA14D5B30E8D5339056A089AA1D39'
       url = 'https://huggingface.co/JianyuanWang/skyseg/resolve/main/skyseg.onnx' }
)

function Set-Paso([string]$paso, [string]$error = '', [switch]$sinPython) {
    Write-Host "  $paso $error"
    if (-not $Estado) { return }
    $dato = @{ paso = $paso; error = $error; sinPython = [bool]$sinPython }
    [IO.File]::WriteAllText($Estado, (ConvertTo-Json $dato -Compress))
}

function Find-Python {
    $lista = @()
    $py = Get-Command py.exe -ErrorAction SilentlyContinue
    if ($py) { foreach ($v in '3.13', '3.12', '3.11', '3.14', '3.10') { $lista += , @($py.Source, "-$v") } }
    Get-Command python.exe -All -ErrorAction SilentlyContinue | Where-Object { $_.Source -notlike '*\WindowsApps\*' } | ForEach-Object { $lista += , @($_.Source) }
    Get-ChildItem "$env:LOCALAPPDATA\Programs\Python\Python3*\python.exe", "$env:ProgramFiles\Python3*\python.exe" -ErrorAction SilentlyContinue | ForEach-Object { $lista += , @($_.FullName) }
    foreach ($p in $lista) {
        $ErrorActionPreference = 'SilentlyContinue'
        $r = & $p[0] @($p | Select-Object -Skip 1) -c "import sys,struct;print(sys.executable if (3,10)<=sys.version_info[:2]<=(3,14) and struct.calcsize('P')==8 else '')" 2>$null
        $ErrorActionPreference = 'Stop'
        if ($r) { return [string]$r }
    }
}

try {
    Set-Paso 'Buscando Python...'
    $python = Find-Python
    if (-not $python) { Set-Paso '' 'Falta Python.' -sinPython; exit 3 }
    Set-Paso 'Paso 1 de 3: instalando lo que necesita Python (unos 100 MB)...'
    $propio = Join-Path $entorno 'Scripts\python.exe'
    if (-not (Test-Path -LiteralPath $propio)) { & $python -m venv $entorno; if ($LASTEXITCODE) { throw 'No se pudo crear el Python propio.' } }
    & $propio -m pip install --disable-pip-version-check --quiet --only-binary :all: numpy pillow opencv-python-headless onnxruntime
    if ($LASTEXITCODE) { throw 'No se pudieron instalar las piezas de Python. Revisa la conexion a internet.' }

    $n = 2
    foreach ($m in $modelos) {
        $destino = Join-Path $aqui $m.archivo
        if (-not (Test-Path -LiteralPath $destino) -or (Get-FileHash -LiteralPath $destino).Hash -ne $m.sha) {
            Set-Paso "Paso $n de 3: descargando $($m.archivo) ($($m.megas) MB). Puede tardar varios minutos..."
            (New-Object Net.WebClient).DownloadFile($m.url, "$destino.parte")
            if ((Get-FileHash -LiteralPath "$destino.parte").Hash -ne $m.sha) { Remove-Item -LiteralPath "$destino.parte"; throw "La descarga de $($m.archivo) llego mal." }
            Move-Item -LiteralPath "$destino.parte" $destino -Force
        }
        $n++
    }
    & $propio -c "import cv2, numpy, PIL, onnxruntime"
    if ($LASTEXITCODE) { throw 'Falta una pieza de Windows llamada "Visual C++ Redistributable x64". Se descarga gratis de la pagina de Microsoft.' }
    [IO.File]::WriteAllText($listo, 'El recortador esta preparado.')
    Set-Paso 'Listo.'
    exit 0
}
catch {
    $texto = $_.Exception.Message
    if ($texto -match 'remoto|remote|conex|connect|resolver|resolve|tiempo de espera|timed out') { $texto = 'no hay conexion a internet o se corto la descarga.' }
    Set-Paso '' $texto
    exit 1
}
