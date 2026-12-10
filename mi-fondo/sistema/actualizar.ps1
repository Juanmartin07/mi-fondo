# Instala una version nueva de Mi fondo. Lo lanza el ayudante SOLO cuando la persona pulsa "Actualizar".
# 1. Descarga el instalador y su firma, solo del repositorio de Mi fondo en GitHub.
# 2. Comprueba la firma con la llave publica de aqui abajo. Si no coincide, no instala nada.
# 3. Lo ejecuta sin preguntas y sin ninguna ventana (/VERYSILENT; el avance se ve en Ajustes) y se conservan los datos.
param([string]$Repositorio, [string]$Version, [string]$Url, [string]$FirmaUrl, [string]$Estado)
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$llavePublica = '<RSAKeyValue><Modulus>t0ltBXHjQGbHLcMgipCdPH81qsdN712peRIt0UYsdbUsINbQa3pwDoNFajpMCmR9yzBZqsGsws+y8UuicBUpqOsiEc+OczbV+66+BiNF12dRIcsAKQmEOGmZTyKTdEIqeeO8+HxUO3LIZMiOTfknPXM1ni+jGJ1lTgzRIS6pUdjtNO+MHKlqOPY6QsuOA/Jid1FrdjHBfHyy9CcULbRNYrqfrFOhuz6QzyGrU8BUabqMl/1w4nBNWt8YsOUx5R+w5Ev4zdOBvy4goiOKzqDS5lkJ2Hwrn0/J/tDBrqW85XOIhZbLSm8Rk/uKBhamN32wQqMhkyzl8r0fMD6zqDsZGQ==</Modulus><Exponent>AQAB</Exponent></RSAKeyValue>'

function Set-Paso([string]$paso, [string]$error = '') {
    [IO.File]::WriteAllText($Estado, (ConvertTo-Json @{ paso = $paso; error = $error; version = $Version } -Compress))
}

try {
    if ($Repositorio -notmatch '^[A-Za-z0-9-]+/mi-fondo$' -or $Version -notmatch '^\d+(\.\d+){1,3}$') { throw 'datos de la version no validos' }
    $prefijo = "https://github.com/$Repositorio/releases/download/"
    foreach ($u in $Url, $FirmaUrl) { if (-not $u.StartsWith($prefijo)) { throw 'la descarga no viene del repositorio de Mi fondo' } }

    $carpeta = Join-Path $env:TEMP 'MiFondo-actualizacion'
    $null = New-Item -ItemType Directory -Force $carpeta
    $instalador = Join-Path $carpeta "Instalar-Mi-fondo-$Version.exe"
    $firma = "$instalador.firma"
    Set-Paso "Descargando la version $Version..."
    $web = New-Object Net.WebClient
    $web.Headers['User-Agent'] = 'MiFondo-actualizador'
    $web.DownloadFile($FirmaUrl, $firma)
    $web.DownloadFile($Url, $instalador)

    Set-Paso 'Comprobando que el archivo es autentico...'
    $rsa = New-Object Security.Cryptography.RSACryptoServiceProvider
    $rsa.FromXmlString($llavePublica)
    $bytes = [IO.File]::ReadAllBytes($instalador)
    $sello = [Convert]::FromBase64String(([IO.File]::ReadAllText($firma)).Trim())
    if (-not $rsa.VerifyData($bytes, 'SHA256', $sello)) {
        Remove-Item -LiteralPath $instalador, $firma -Force -ErrorAction SilentlyContinue
        Set-Paso '' 'El archivo descargado no tiene la firma de Mi fondo. Por seguridad no se instalo nada.'
        exit 2
    }

    Set-Paso 'Instalando. El fondo parpadeara un momento...'
    $p = Start-Process -FilePath $instalador -ArgumentList '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /ACTUALIZAR=1' -PassThru -Wait
    Remove-Item -LiteralPath $instalador, $firma -Force -ErrorAction SilentlyContinue
    if ($p.ExitCode -ne 0) { Set-Paso '' "La instalacion no termino (codigo $($p.ExitCode)). Tu version anterior sigue funcionando."; exit 3 }
    Set-Paso 'Listo.'
    exit 0
}
catch {
    $t = $_.Exception.Message
    if ($t -match '\(404\)') { $t = 'esa version ya no esta en GitHub.' }
    elseif ($t -match 'remoto|remote|conex|connect|resolver|resolve|tiempo de espera|timed out') { $t = 'no hay conexion a internet o se corto la descarga.' }
    Set-Paso '' "No se pudo actualizar: $t Tu version actual sigue funcionando."
    exit 1
}