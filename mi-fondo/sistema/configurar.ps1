# Configura (o quita) Mi fondo en esta laptop. Lo usa el instalador; no hace falta abrirlo a mano.
#   -Accion ciudad        busca una ciudad y devuelve las coincidencias
#   -Accion parar         cierra Mi fondo (icono y ayudante) antes de copiar los archivos nuevos
#   -Accion instalar      pasa los datos de una version anterior, ciudad, icono, ayudante y Lively
#   -Accion desinstalar   deja todo como estaba (tus fotos y ajustes solo se borran si lo pides)
# Los programas van en esta carpeta y se reemplazan al actualizar. Lo de cada persona va en "datos".
param(
    [Parameter(Mandatory)][ValidateSet('ciudad', 'parar', 'instalar', 'desinstalar')][string]$Accion,
    [string]$Entrada, [string]$Salida, [string]$Anterior,
    [switch]$OcultarIconos, [switch]$LivelyNuevo, [switch]$MuelleNuevo, [switch]$QuitarLively, [switch]$QuitarMuelle,
    [switch]$Recortador, [switch]$Actualizando, [switch]$SoloDatos
)
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$sinBom = New-Object Text.UTF8Encoding $false
$conBom = New-Object Text.UTF8Encoding $true

if ($Accion -eq 'ciudad') {
    # Entrada: archivo con lo que escribio la persona. Salida: una linea por ciudad, "nombre|lat|lon|descripcion".
    $lineas = @()
    try {
        # El buscador solo entiende el nombre: de "Cuenca, Ecuador" se busca Cuenca y lo de Ecuador va primero.
        $partes = @([IO.File]::ReadAllText($Entrada).Split(',') | ForEach-Object { $_.Trim() } | Where-Object { $_ })
        $texto = [Uri]::EscapeDataString($partes[0])
        $web = New-Object Net.WebClient
        $web.Encoding = [Text.Encoding]::UTF8
        $r = $web.DownloadString("https://geocoding-api.open-meteo.com/v1/search?count=20&language=es&format=json&name=$texto") | ConvertFrom-Json
        $inv = [Globalization.CultureInfo]::InvariantCulture
        $lineas = @(foreach ($c in $r.results) {
            $sitio = @($c.name, $c.admin1, $c.country | Where-Object { $_ } | Select-Object -Unique) -join ', '
            (@($c.name, ([double]$c.latitude).ToString($inv), ([double]$c.longitude).ToString($inv), $sitio) | ForEach-Object { ([string]$_).Replace('|', ' ') }) -join '|'
        })
        if ($partes.Count -gt 1) {
            $resto = $partes[-1]
            $buenas = @($lineas | Where-Object { $_.Split('|')[3].IndexOf($resto, [StringComparison]::CurrentCultureIgnoreCase) -ge 0 })
            if ($buenas.Count) { $lineas = $buenas }
        }
        $lineas = @($lineas | Select-Object -First 12)
        $codigo = 0
    } catch { $codigo = 2 }   # sin internet
    [IO.File]::WriteAllLines($Salida, [string[]]$lineas, $conBom)
    exit $codigo
}

$carpeta = Split-Path -Parent $PSScriptRoot
$datos = Join-Path $carpeta 'datos'
$archivoEstado = Join-Path $PSScriptRoot 'instalacion.json'
$registro = Join-Path $env:TEMP 'mi-fondo-instalacion.log'
function Write-Registro($t) { try { Add-Content -LiteralPath $registro -Value ('{0:HH:mm:ss} {1}' -f (Get-Date), $t) -Encoding UTF8 } catch { } }
Write-Registro "--- $Accion en $carpeta"

# ---------- Cerrar Mi fondo (el icono y el ayudante, tambien los de versiones anteriores) ----------
function Stop-MiFondo {
    for ($vuelta = 0; $vuelta -lt 2; $vuelta++) {
        # Primero el icono: si no, vuelve a abrir el ayudante
        Get-Process 'Mi fondo' -ErrorAction SilentlyContinue | ForEach-Object { try { Stop-Process -Id $_.Id -Force } catch { } }
        Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" |
            Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -and $_.CommandLine -match '-File' -and
                           ($_.CommandLine -match '\\ayudante\.ps1' -or $_.CommandLine -match 'ayudante-musica\.ps1') } |
            ForEach-Object { try { Stop-Process -Id $_.ProcessId -Force } catch { } }
        Start-Sleep -Milliseconds 800
    }
}
if ($Accion -eq 'parar') { Stop-MiFondo; Write-Registro 'parado'; exit 0 }

# ---------- Iconos del escritorio (lo mismo que clic derecho > Ver > Mostrar iconos) ----------
Add-Type -Namespace MiFondo -Name Escritorio -MemberDefinition @"
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string clase, string titulo);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr padre, IntPtr tras, string clase, string titulo);
[DllImport("user32.dll")] public static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, IntPtr l, uint f, uint t, out IntPtr r);
"@
function Get-IconosVisibles {
    $v = (Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced' -Name HideIcons -ErrorAction SilentlyContinue).HideIcons
    $v -ne 1
}
function Set-IconosVisibles([bool]$ver) {
    if ((Get-IconosVisibles) -eq $ver) { return }
    $nada = [IntPtr]::Zero
    $vista = [MiFondo.Escritorio]::FindWindowEx([MiFondo.Escritorio]::FindWindow('Progman', [NullString]::Value), $nada, 'SHELLDLL_DefView', [NullString]::Value)
    $w = $nada
    while ($vista -eq $nada) {
        $w = [MiFondo.Escritorio]::FindWindowEx($nada, $w, 'WorkerW', [NullString]::Value)
        if ($w -eq $nada) { break }
        $vista = [MiFondo.Escritorio]::FindWindowEx($w, $nada, 'SHELLDLL_DefView', [NullString]::Value)
    }
    if ($vista -ne $nada) { $null = [MiFondo.Escritorio]::SendMessageTimeout($vista, 0x111, [IntPtr]0x7402, $nada, 2, 5000, [ref]$nada) }
}

# ---------- El icono de Mi fondo (abre el ayudante escondido) ----------
function Start-MiFondo {
    # Se abre desde el Explorador, igual que al encender la laptop. Si lo abre el instalador
    # directamente, los iconos de las apps de la Store (WhatsApp, Spotify) salen en blanco.
    Start-Process explorer.exe "`"$(Join-Path $PSScriptRoot 'Mi fondo.exe')`""
    for ($i = 0; $i -lt 40; $i++) {
        Start-Sleep 1
        if (Invoke-Ayudante 'GET' 'estado') { return $true }
    }
    $false
}
function Invoke-Ayudante($metodo, $ruta, $cuerpo) {
    try {
        $web = New-Object Net.WebClient
        $web.Headers['Origin'] = 'https://instalador.localhost'
        if ($metodo -eq 'GET') { return $web.DownloadString("http://localhost:47615/$ruta") }
        return $web.UploadString("http://localhost:47615/$ruta", $cuerpo)
    } catch { return $null }
}

# ---------- Lively ----------
function Get-Lively {
    $clave = 'Software\Microsoft\Windows\CurrentVersion\Uninstall\{E3E43E1B-DEC8-44BF-84A6-243DBA3F2CB1}}_is1'
    $sitios = @(foreach ($r in "HKCU:\$clave", "HKLM:\$clave", "HKLM:\$($clave.Replace('Software\', 'Software\WOW6432Node\'))") {
        (Get-ItemProperty -LiteralPath $r -ErrorAction SilentlyContinue).InstallLocation
    }) + "$env:LOCALAPPDATA\Programs\Lively Wallpaper", "${env:ProgramFiles(x86)}\Lively Wallpaper", "$env:ProgramFiles\Lively Wallpaper"
    foreach ($s in $sitios) { if ($s) { $e = Join-Path $s 'Lively.exe'; if (Test-Path -LiteralPath $e) { return $e } } }
}
$datosLively = Join-Path $env:LOCALAPPDATA 'Lively Wallpaper'
$ajustes = Join-Path $datosLively 'Settings.json'
$reparto = Join-Path $datosLively 'WallpaperLayout.json'
function Test-LivelyAbierto { [bool](Get-Process Lively -ErrorAction SilentlyContinue) }
function Stop-Lively($exe) {
    if (-not (Test-LivelyAbierto)) { return }
    if ($exe) { Start-Process $exe '--shutdown true' }
    for ($i = 0; $i -lt 20 -and (Test-LivelyAbierto); $i++) { Start-Sleep -Milliseconds 700 }
    Get-Process Lively, Lively.UI.WinUI -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep 1
}
function Get-CarpetaBiblioteca {
    try { $d = ([IO.File]::ReadAllText($ajustes) | ConvertFrom-Json).WallpaperDir } catch { $d = $null }
    if (-not $d) { $d = Join-Path $datosLively 'Library' }
    Join-Path $d 'wallpapers'
}
# Cambia solo esas opciones y deja el resto del archivo igual.
function Set-AjustesLively($valores) {
    if (-not (Test-Path -LiteralPath $ajustes)) {
        $null = New-Item -ItemType Directory -Force $datosLively
        [IO.File]::WriteAllText($ajustes, (ConvertTo-Json $valores), $sinBom)
        return
    }
    $t = [IO.File]::ReadAllText($ajustes)
    foreach ($k in $valores.Keys) { $t = [regex]::Replace($t, "(`"$k`"\s*:\s*)(true|false|\d+)", "`${1}$((ConvertTo-Json $valores[$k]))") }
    [IO.File]::WriteAllText($ajustes, $t, $sinBom)
}
$pagina = Join-Path $carpeta 'index.html'
function Test-FondoPuesto {
    [bool](Get-CimInstance Win32_Process -Filter "Name like 'Lively.Player%'" | Where-Object { $_.CommandLine -and $_.CommandLine.Contains("`"$pagina`"") })
}
# Las fichas de la biblioteca de Lively que abren Mi fondo (de esta version o de una anterior).
function Get-FichasMiFondo([string[]]$paginas) {
    $biblioteca = Get-CarpetaBiblioteca
    if (-not (Test-Path -LiteralPath $biblioteca)) { return @() }
    @(Get-ChildItem -LiteralPath $biblioteca -Directory | Where-Object {
        $i = Join-Path $_.FullName 'LivelyInfo.json'
        if (-not (Test-Path -LiteralPath $i)) { return $false }
        try { $j = [IO.File]::ReadAllText($i) | ConvertFrom-Json; $f = [string]$j.FileName } catch { return $false }
        if ($paginas | Where-Object { $_ -and $f -ieq $_ }) { return $true }
        # La ficha de la version 1.x: su carpeta ya no existe o es una 1.x (tiene ayudante-musica.ps1)
        [string]$j.Title -eq 'Mi fondo interactivo' -and $f -match '\\(mi-fondo|Mi fondo)\\index\.html$' -and $f -notmatch '\\Programs\\' -and
            (-not (Test-Path -LiteralPath $f) -or (Test-Path -LiteralPath (Join-Path (Split-Path $f) 'ayudante-musica.ps1')))
    })
}

# ---------- Datos de cada persona ----------
function Get-Huella($ruta) {
    $e = Get-Item -LiteralPath $ruta
    '{0}-{1}' -f $e.Length, [long][Math]::Floor(([DateTimeOffset]$e.LastWriteTimeUtc).ToUnixTimeMilliseconds() / 1000)
}
function Read-Json($ruta) {
    if (-not (Test-Path -LiteralPath $ruta)) { return $null }
    try { [IO.File]::ReadAllText($ruta) | ConvertFrom-Json } catch { $null }
}
function Write-Json($ruta, $objeto) { [IO.File]::WriteAllText($ruta, (ConvertTo-Json $objeto -Depth 20), $sinBom) }
function Set-Propiedad($objeto, $nombre, $valor) { $objeto | Add-Member -NotePropertyName $nombre -NotePropertyValue $valor -Force }
function Copy-SiFalta($origen, $destino) {
    if (-not (Test-Path -LiteralPath $origen)) { return }
    $null = New-Item -ItemType Directory -Force $destino
    Get-ChildItem -LiteralPath $origen -File | Where-Object { -not (Test-Path -LiteralPath (Join-Path $destino $_.Name)) } |
        ForEach-Object { Copy-Item -LiteralPath $_.FullName (Join-Path $destino $_.Name) }
}

# Busca una instalacion anterior (antes Mi fondo vivia en una carpeta normal con sus archivos sueltos).
function Find-Anterior {
    if ($Anterior -and (Test-Path -LiteralPath (Join-Path $Anterior 'config.js'))) { return $Anterior }   # la que se pidio
    $sitios = @($Anterior, (Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'mi-fondo'), (Join-Path $env:USERPROFILE 'Mi fondo'))
    $buenos = @($sitios | Where-Object {
        $_ -and (Test-Path -LiteralPath (Join-Path $_ 'config.js')) -and (Test-Path -LiteralPath (Join-Path $_ 'ayudante-musica.ps1')) -and
        ((Resolve-Path -LiteralPath $_).Path.TrimEnd('\') -ine $carpeta.TrimEnd('\'))
    })
    # Si hay varias, la que se uso por ultima vez
    $buenos | Sort-Object { $g = Join-Path $_ 'guardado.json'; if (Test-Path -LiteralPath $g) { (Get-Item -LiteralPath $g).LastWriteTimeUtc } else { [datetime]::MinValue } } -Descending |
        Select-Object -First 1
}

$FOTO_ORIGINAL = 'Foto original.jpg'
function Copy-Anterior($origen) {
    Write-Registro "pasando datos de $origen"
    foreach ($c in 'fotos', 'fondos', 'iconos') { Copy-SiFalta (Join-Path $origen $c) (Join-Path $datos $c) }
    $recortes = Join-Path $datos 'recortes'
    $null = New-Item -ItemType Directory -Force $recortes
    $indice = Read-Json (Join-Path $recortes 'indice.json'); if (-not $indice) { $indice = New-Object psobject }
    $indiceViejo = Read-Json (Join-Path $origen 'recortes\indice.json')
    Get-ChildItem -LiteralPath (Join-Path $origen 'recortes') -File -Filter '*.webp' -ErrorAction SilentlyContinue | ForEach-Object {
        if (-not (Test-Path -LiteralPath (Join-Path $recortes $_.Name))) { Copy-Item -LiteralPath $_.FullName (Join-Path $recortes $_.Name) }
    }
    if ($indiceViejo) { foreach ($p in $indiceViejo.PSObject.Properties) { if (-not $indice.PSObject.Properties[$p.Name]) { Set-Propiedad $indice $p.Name $p.Value } } }
    foreach ($a in 'guardado.json', 'apps-instaladas.json') {
        $o = Join-Path $origen $a
        if ((Test-Path -LiteralPath $o) -and -not (Test-Path -LiteralPath (Join-Path $datos $a))) { Copy-Item -LiteralPath $o (Join-Path $datos $a) }
    }
    # Lo que se cambio a mano en config.js: el fondo lo compara con lo de fabrica de la 1.1
    $t = [IO.File]::ReadAllText((Join-Path $origen 'config.js'))
    if ($t -match '(?m)^const CONFIG = ') {
        $t = "// Tu config.js de la version anterior. Mi fondo usa solo lo que habias cambiado.`r`n" + ($t -replace '(?m)^const CONFIG = ', 'const CONFIG_ANTERIOR = ')
        [IO.File]::WriteAllText((Join-Path $datos 'config-anterior.js'), $t, $sinBom)
    }
    # La foto "original" de antes (fondo.jpg con su recorte sujeto.png) pasa a ser un fondo mas
    $foto = Join-Path $origen 'fondo.jpg'
    if (Test-Path -LiteralPath $foto) {
        $nueva = Join-Path $datos "fondos\$FOTO_ORIGINAL"
        if (-not (Test-Path -LiteralPath $nueva)) { Copy-Item -LiteralPath $foto $nueva }
        $sujeto = Join-Path $origen 'sujeto.png'
        $hay = Test-Path -LiteralPath $sujeto
        if ($hay) { Copy-Item -LiteralPath $sujeto (Join-Path $recortes "$FOTO_ORIGINAL.paisaje.webp") -Force }
        Set-Propiedad $indice $FOTO_ORIGINAL ([pscustomobject]@{ huella = (Get-Huella $nueva); objeto = $false; paisaje = $hay; auto = $(if ($hay) { 'paisaje' } else { 'no' }) })
        $g = Read-Json (Join-Path $datos 'guardado.json')
        if ($g -and $g.diseno) {
            if ($g.diseno.fotos -and $g.diseno.fotos.PSObject.Properties['@original']) {
                if (-not $g.diseno.fotos.PSObject.Properties[$FOTO_ORIGINAL]) { Set-Propiedad $g.diseno.fotos $FOTO_ORIGINAL $g.diseno.fotos.'@original' }
                $g.diseno.fotos.PSObject.Properties.Remove('@original')
            }
            if (-not $g.diseno.PSObject.Properties['fondo'] -or -not [string]$g.diseno.fondo) { Set-Propiedad $g.diseno 'fondo' $FOTO_ORIGINAL }
            Write-Json (Join-Path $datos 'guardado.json') $g
        }
    }
    Write-Json (Join-Path $recortes 'indice.json') $indice
    # Los modelos del recortador (400 MB): asi no hay que descargarlos otra vez
    $modelos = $false
    foreach ($m in 'birefnet-lite.onnx', 'skyseg.onnx') {
        $o = Join-Path $origen "recortador\$m"
        $d = Join-Path $carpeta "recortador\$m"
        if ((Test-Path -LiteralPath $o) -and -not (Test-Path -LiteralPath $d)) { Copy-Item -LiteralPath $o $d; $modelos = $true }
    }
    [IO.File]::WriteAllText((Join-Path $datos 'migrado.txt'), "Datos pasados desde: $origen`r`nFecha: $(Get-Date -Format 'yyyy-MM-dd HH:mm')`r`nLa carpeta anterior no se borro.", $sinBom)
    $modelos
}

# Los fondos que trae Mi fondo: se copian a datos una sola vez (si alguien borra uno, no vuelve).
function Copy-Incluidos {
    $lista = Join-Path $datos 'incluidos.txt'
    $ya = @(if (Test-Path -LiteralPath $lista) { [IO.File]::ReadAllLines($lista) })
    $recortes = Join-Path $datos 'recortes'
    $indice = Read-Json (Join-Path $recortes 'indice.json'); if (-not $indice) { $indice = New-Object psobject }
    $suyo = Read-Json (Join-Path $PSScriptRoot 'incluidos\recortes\indice.json')
    $nuevos = @()
    foreach ($f in Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'incluidos\fondos') -File) {
        if ($ya -contains $f.Name) { continue }
        $nuevos += $f.Name
        $destino = Join-Path $datos "fondos\$($f.Name)"
        if (Test-Path -LiteralPath $destino) { continue }
        Copy-Item -LiteralPath $f.FullName $destino
        foreach ($t in 'objeto', 'paisaje') {
            $r = Join-Path $PSScriptRoot "incluidos\recortes\$($f.Name).$t.webp"
            if (Test-Path -LiteralPath $r) { Copy-Item -LiteralPath $r (Join-Path $recortes "$($f.Name).$t.webp") -Force }
        }
        $dato = $suyo.($f.Name)
        if ($dato) { Set-Propiedad $indice $f.Name ([pscustomobject]@{ huella = (Get-Huella $destino); objeto = [bool]$dato.objeto; paisaje = [bool]$dato.paisaje; auto = [string]$dato.auto }) }
    }
    Write-Json (Join-Path $recortes 'indice.json') $indice
    if ($nuevos.Count) { [IO.File]::AppendAllText($lista, (($nuevos -join "`r`n") + "`r`n"), $sinBom) }
}

# La ciudad del clima va en datos\guardado.json (ajustes.clima), igual que si se elige en Ajustes.
function Set-Ciudad($archivo) {
    $c = [IO.File]::ReadAllText($archivo).Trim().Split('|')
    if ($c.Count -lt 3 -or $c[1] -notmatch '^-?\d+(\.\d+)?$' -or $c[2] -notmatch '^-?\d+(\.\d+)?$') { Write-Registro "ciudad no valida: $($c -join '|')"; return }
    $inv = [Globalization.CultureInfo]::InvariantCulture
    $ruta = Join-Path $datos 'guardado.json'
    $g = Read-Json $ruta; if (-not $g) { $g = New-Object psobject }
    if (-not $g.PSObject.Properties['ajustes'] -or -not $g.ajustes) { Set-Propiedad $g 'ajustes' (New-Object psobject) }
    if (-not $g.ajustes.PSObject.Properties['clima'] -or -not $g.ajustes.clima) { Set-Propiedad $g.ajustes 'clima' (New-Object psobject) }
    Set-Propiedad $g.ajustes.clima 'nombre' ($c[0] -replace '[\r\n]', '')
    Set-Propiedad $g.ajustes.clima 'latitud' ([double]::Parse($c[1], $inv))
    Set-Propiedad $g.ajustes.clima 'longitud' ([double]::Parse($c[2], $inv))
    Write-Json $ruta $g
    Write-Registro "ciudad: $($c[0])"
}

# Accesos de inicio de versiones anteriores (abrian el ayudante viejo). Se guardan en datos por si acaso.
function Remove-InicioAnterior {
    $inicio = [Environment]::GetFolderPath('Startup')
    $shell = New-Object -ComObject WScript.Shell
    foreach ($l in Get-ChildItem -LiteralPath $inicio -Filter '*.lnk' -File -ErrorAction SilentlyContinue) {
        try { $a = $shell.CreateShortcut($l.FullName); $texto = "$($a.TargetPath) $($a.Arguments)" } catch { continue }
        if ($texto -match 'ayudante-musica\.ps1' -or $texto -match 'Activar botones de musica') {
            $copia = Join-Path $datos 'respaldo-inicio'
            $null = New-Item -ItemType Directory -Force $copia
            Move-Item -LiteralPath $l.FullName (Join-Path $copia $l.Name) -Force
            Write-Registro "acceso de inicio anterior guardado: $($l.Name)"
        }
    }
}

# ---------- Quitar la version 1.x, cuando ya esta todo pasado y el fondo nuevo funciona ----------
Add-Type -Namespace MiFondo -Name Papelera -MemberDefinition @"
[StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
public struct Operacion { public IntPtr hwnd; public uint wFunc; public string pFrom; public string pTo; public ushort fFlags; public bool fAnyOperationsAborted; public IntPtr hNameMappings; public string lpszProgressTitle; }
[DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern int SHFileOperation(ref Operacion op);
// A la Papelera de reciclaje, sin preguntas ni ventanas
public static int AlaPapelera(string ruta) {
    Operacion op = new Operacion(); op.wFunc = 3; op.pFrom = ruta + "\0\0"; op.fFlags = 0x40 | 0x10 | 0x4 | 0x400;
    return SHFileOperation(ref op);
}
"@
function Test-Copiado($origen) {
    foreach ($c in 'fotos', 'fondos', 'iconos') {
        foreach ($a in Get-ChildItem -LiteralPath (Join-Path $origen $c) -File -ErrorAction SilentlyContinue) {
            if (-not (Test-Path -LiteralPath (Join-Path $datos "$c\$($a.Name)"))) { Write-Registro "falta copiar $c\$($a.Name)"; return $false }
        }
    }
    if ((Test-Path -LiteralPath (Join-Path $origen 'guardado.json')) -and -not (Test-Path -LiteralPath (Join-Path $datos 'guardado.json'))) { return $false }
    if ((Test-Path -LiteralPath (Join-Path $origen 'config.js')) -and -not (Test-Path -LiteralPath (Join-Path $datos 'config-anterior.js'))) { return $false }
    $true
}
function Remove-Anterior($origen) {
    $o = (Resolve-Path -LiteralPath $origen).Path.TrimEnd('\')
    $prohibidas = @($env:USERPROFILE, [Environment]::GetFolderPath('MyDocuments'), [Environment]::GetFolderPath('Desktop'), $carpeta, (Split-Path $o -Qualifier)) | ForEach-Object { "$_".TrimEnd('\') }
    if ($prohibidas -contains $o -or $carpeta.StartsWith($o + '\', [StringComparison]::OrdinalIgnoreCase)) { Write-Registro "no se quita $o (carpeta protegida)"; return }
    foreach ($a in 'config.js', 'index.html', 'ayudante-musica.ps1') { if (-not (Test-Path -LiteralPath (Join-Path $o $a))) { Write-Registro "no se quita $o (no parece Mi fondo 1.x)"; return } }
    if (-not (Test-Copiado $o)) { Write-Registro "no se quita $o (no esta todo copiado)"; return }
    # Accesos directos que abrian la version vieja (escritorio, menu Inicio, inicio de Windows)
    $shell = New-Object -ComObject WScript.Shell
    foreach ($d in [Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'), [Environment]::GetFolderPath('Startup')) {
        foreach ($l in Get-ChildItem -LiteralPath $d -Filter '*.lnk' -File -Recurse -ErrorAction SilentlyContinue) {
            try { $s = $shell.CreateShortcut($l.FullName); $texto = "$($s.TargetPath) $($s.Arguments) $($s.WorkingDirectory)" } catch { continue }
            if ($texto.IndexOf($o + '\', [StringComparison]::OrdinalIgnoreCase) -ge 0 -or $s.TargetPath -ieq $o) {
                Remove-Item -LiteralPath $l.FullName -Force -ErrorAction SilentlyContinue; Write-Registro "acceso viejo quitado: $($l.Name)"
            }
        }
    }
    # Su entrada en "Aplicaciones instaladas", si tenia una propia
    foreach ($k in Get-ChildItem 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall' -ErrorAction SilentlyContinue) {
        $u = Get-ItemProperty -LiteralPath $k.PSPath -ErrorAction SilentlyContinue
        if ($u -and "$($u.InstallLocation)".TrimEnd('\') -ieq $o) { Remove-Item -LiteralPath $k.PSPath -Recurse -Force -ErrorAction SilentlyContinue; Write-Registro "entrada de desinstalar vieja quitada: $($k.PSChildName)" }
    }
    # Los modelos del recortador ya estan copiados (400 MB): no hace falta guardarlos en la Papelera
    $viejo = Join-Path $o 'recortador'
    if (Test-Path -LiteralPath $viejo) {
        $todos = $true
        foreach ($m in Get-ChildItem -LiteralPath $viejo -Filter '*.onnx' -File) {
            $n = Join-Path $carpeta "recortador\$($m.Name)"
            if (-not (Test-Path -LiteralPath $n) -or (Get-Item -LiteralPath $n).Length -ne $m.Length) { $todos = $false }
        }
        if ($todos) { Remove-Item -LiteralPath $viejo -Recurse -Force -ErrorAction SilentlyContinue }
    }
    $r = [MiFondo.Papelera]::AlaPapelera($o)
    if (Test-Path -LiteralPath $o) { Write-Registro "la carpeta anterior no se pudo mandar a la Papelera ($r)"; return }
    Write-Registro "carpeta anterior a la Papelera: $o"
    $nota = Join-Path $datos 'migrado.txt'
    if (Test-Path -LiteralPath $nota) { [IO.File]::WriteAllText($nota, ([IO.File]::ReadAllText($nota) -replace 'La carpeta anterior no se borro\.', 'La carpeta anterior se mando a la Papelera de reciclaje.'), $sinBom) }
}

# ==================== INSTALAR ====================
if ($Accion -eq 'instalar') {
    $fallos = 0
    foreach ($c in 'fotos', 'fondos', 'recortes', 'iconos') { $null = New-Item -ItemType Directory -Force (Join-Path $datos $c) }

    # Como estaba todo antes. Si se instala encima, vale lo apuntado la primera vez.
    if (Test-Path -LiteralPath $archivoEstado) { $estado = [IO.File]::ReadAllText($archivoEstado) | ConvertFrom-Json }
    else {
        $estado = [pscustomobject]@{ livelyNuevo = $false; muelleNuevo = $false; iconosVisibles = (Get-IconosVisibles); iconosOcultados = $false; livelyAbierto = (Test-LivelyAbierto); ajustes = $null; reparto = $null }
        if (-not $LivelyNuevo) {
            try { $a = [IO.File]::ReadAllText($ajustes) | ConvertFrom-Json; $estado.ajustes = @{ InputForward = [int]$a.InputForward; MouseInputMovAlways = [bool]$a.MouseInputMovAlways; Startup = [bool]$a.Startup } } catch { }
            try { $estado.reparto = [IO.File]::ReadAllText($reparto) } catch { }
        }
    }
    if ($LivelyNuevo) { $estado.livelyNuevo = $true }
    if ($MuelleNuevo) { $estado.muelleNuevo = $true }
    if ($OcultarIconos) { $estado.iconosOcultados = $true }
    [IO.File]::WriteAllText($archivoEstado, (ConvertTo-Json $estado -Depth 5), $sinBom)

    if (-not $SoloDatos) { Stop-MiFondo; Remove-InicioAnterior }

    # Datos de una version anterior (solo la primera vez)
    $anteriorUsada = $null
    $hayModelos = $false
    if (-not (Test-Path -LiteralPath (Join-Path $datos 'migrado.txt'))) {
        $anteriorUsada = Find-Anterior
        if ($anteriorUsada) {
            try { $hayModelos = Copy-Anterior $anteriorUsada } catch { $fallos += 32; Write-Registro "pasar datos: $_" }
        }
    }
    try { Copy-Incluidos } catch { Write-Registro "fondos incluidos: $_" }
    if ($Entrada -and (Test-Path -LiteralPath $Entrada)) { try { Set-Ciudad $Entrada } catch { Write-Registro "ciudad: $_" } }
    if ($SoloDatos) { Write-Registro "solo datos, fallos = $fallos"; exit $fallos }   # para probar: no toca Lively ni el inicio

    if (-not (Start-MiFondo)) { $fallos += 1; Write-Registro 'el ayudante no respondio' }
    elseif (($Recortador -or $hayModelos) -and -not (Test-Path -LiteralPath (Join-Path $carpeta 'recortador\listo.txt'))) {
        $null = Invoke-Ayudante 'POST' 'recortador' '{}'   # se prepara escondido; se ve en Ajustes > Profundidad
    }

    $lively = Get-Lively
    if (-not $lively) { $fallos += 2; Write-Registro 'no se encontro Lively' }
    else {
        try {
            Stop-Lively $lively
            # Mouse y teclado (para buscar apps y escribir en Ajustes) activados, abrir con Windows y sin el asistente de bienvenida.
            Set-AjustesLively ([ordered]@{ IsFirstRun = $false; InputForward = 2; MouseInputMovAlways = $true; Startup = $true })
            # La ficha que ya mostraba Mi fondo (de esta version o de la anterior) pasa a abrir la version nueva
            $paginas = @($pagina)
            if ($anteriorUsada) { $paginas += (Join-Path $anteriorUsada 'index.html') }
            $fichas = @(Get-FichasMiFondo $paginas)
            $ficha = Join-Path (Get-CarpetaBiblioteca) 'mi-fondo'
            $activa = if (Test-Path -LiteralPath $reparto) { [IO.File]::ReadAllText($reparto) } else { '' }
            foreach ($f in $fichas) { if ($activa.Contains(($f.FullName -replace '\\', '\\'))) { $ficha = $f.FullName } }
            $null = New-Item -ItemType Directory -Force $ficha
            Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'miniatura.jpg') $ficha -Force
            $info = [ordered]@{ AppVersion = '2.2.1.0'; Title = 'Mi fondo interactivo'; Thumbnail = 'miniatura.jpg'; Preview = $null; Desc = 'Reloj con profundidad y widgets'
                Author = $null; License = $null; Contact = ''; Type = 1; FileName = $pagina; Arguments = '--system-nowplaying'; IsAbsolutePath = $true; Id = $null; Tags = $null; Version = 0 }
            [IO.File]::WriteAllText((Join-Path $ficha 'LivelyInfo.json'), (ConvertTo-Json $info), $sinBom)
            # Las demas fichas de Mi fondo (de la version anterior) sobran: asi no salen dos en Lively
            $biblio = (Get-CarpetaBiblioteca).TrimEnd('\') + '\'
            foreach ($f in $fichas) {
                if ($f.FullName -eq $ficha -or -not $f.FullName.StartsWith($biblio, [StringComparison]::OrdinalIgnoreCase)) { continue }
                try { Remove-Item -LiteralPath $f.FullName -Recurse -Force; Write-Registro "ficha repetida quitada: $($f.Name)" }
                catch { [IO.File]::WriteAllText((Join-Path $f.FullName 'LivelyInfo.json'), (ConvertTo-Json $info), $sinBom) }
            }
            Write-Registro "ficha de Lively: $ficha"
            # que se cierre del todo el reproductor anterior, para no confundirlo con el nuevo
            for ($j = 0; $j -lt 15 -and (Get-Process 'Lively.Player*' -ErrorAction SilentlyContinue); $j++) { Start-Sleep 1 }
            Start-Process explorer.exe "`"$lively`""
            for ($i = 0; $i -lt 6 -and -not (Test-FondoPuesto); $i++) {
                Start-Sleep 5
                Start-Process $lively "setwp --file `"$ficha`""
                for ($j = 0; $j -lt 10 -and -not (Test-FondoPuesto); $j++) { Start-Sleep 1 }
            }
            for ($j = 0; $j -lt 20 -and -not (Test-FondoPuesto); $j++) { Start-Sleep 1 }
            if (-not (Test-FondoPuesto)) { throw 'Lively no puso el fondo' }
        } catch { $fallos += 4; Write-Registro "Lively: $_" }
    }

    if ($OcultarIconos -and -not $Actualizando) { try { Set-IconosVisibles $false } catch { $fallos += 8; Write-Registro "iconos: $_" } }
    # La version vieja se quita solo si todo salio bien: datos pasados, ayudante nuevo y fondo nuevo puestos
    if ($anteriorUsada -and -not ($fallos -band 39)) { try { Remove-Anterior $anteriorUsada } catch { Write-Registro "quitar version anterior: $_" } }
    Write-Registro "fin, fallos = $fallos"
    exit $fallos
}

# ==================== DESINSTALAR ====================
# "Avisos arriba" apaga el aviso de abajo a la derecha de cada app: aqui se deja como estaba.
function Restore-AvisosWindows {
    $archivo = Join-Path $datos 'avisos-windows.txt'
    if (-not (Test-Path -LiteralPath $archivo)) { return }
    $clave = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Notifications\Settings'
    foreach ($l in [IO.File]::ReadAllLines($archivo)) {
        $p = $l.Split("`t")
        if ($p.Count -ne 2 -or -not $p[0]) { continue }
        try {
            $k = Join-Path $clave $p[0]
            $v = (Get-ItemProperty -LiteralPath $k -Name ShowBanner -ErrorAction Stop).ShowBanner
            if ($v -ne 0) { continue }
            if ($p[1] -match '^\d+$') { Set-ItemProperty -LiteralPath $k -Name ShowBanner -Value ([int]$p[1]) -Type DWord }
            else { Remove-ItemProperty -LiteralPath $k -Name ShowBanner }
        } catch { }
    }
    Remove-Item -LiteralPath $archivo -Force -ErrorAction SilentlyContinue
    Write-Registro 'avisos de Windows devueltos como estaban'
}
$estado = $null
try { $estado = [IO.File]::ReadAllText($archivoEstado) | ConvertFrom-Json } catch { }
Stop-MiFondo
try { Restore-AvisosWindows } catch { Write-Registro "avisos: $_" }
if ($estado -and $estado.iconosOcultados -and $estado.iconosVisibles) { try { Set-IconosVisibles $true } catch { Write-Registro "iconos: $_" } }

try {
    $lively = Get-Lively
    if ($lively) {
        $estabaAbierto = Test-LivelyAbierto
        Stop-Lively $lively
        $fichas = @(Get-FichasMiFondo @($pagina))
        $ahora = if (Test-Path -LiteralPath $reparto) { [IO.File]::ReadAllText($reparto) } else { '' }
        $eraNuestro = $false
        foreach ($f in $fichas) {
            if ($ahora.Contains(($f.FullName -replace '\\', '\\'))) { $eraNuestro = $true }
            Remove-Item -LiteralPath $f.FullName -Recurse -Force
        }
        if ($QuitarLively -and $estado.livelyNuevo) {
            Start-Process (Join-Path (Split-Path $lively) 'unins000.exe') '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART' -Wait
            if (Test-Path -LiteralPath $datosLively) { Remove-Item -LiteralPath $datosLively -Recurse -Force -ErrorAction SilentlyContinue }
            Remove-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name Lively -ErrorAction SilentlyContinue
        }
        else {
            # Si la persona puso otro fondo despues, se respeta.
            if ($eraNuestro) {
                $antes = if ($estado -and $estado.reparto) { $estado.reparto } else { '[]' }
                [IO.File]::WriteAllText($reparto, $antes, $sinBom)
            }
            if ($estado -and $estado.ajustes) {
                Set-AjustesLively ([ordered]@{ InputForward = [int]$estado.ajustes.InputForward; MouseInputMovAlways = [bool]$estado.ajustes.MouseInputMovAlways; Startup = [bool]$estado.ajustes.Startup })
            }
            if ($estabaAbierto) { Start-Process explorer.exe "`"$lively`"" }
        }
    }
} catch { Write-Registro "Lively: $_" }

if ($QuitarMuelle -and $estado.muelleNuevo) {
    try {
        Get-Process Muelle -ErrorAction SilentlyContinue | ForEach-Object { $null = $_.CloseMainWindow() }
        $d = Join-Path $env:LOCALAPPDATA 'Programs\Muelle\uninstall.exe'
        if (-not (Test-Path -LiteralPath $d)) { $d = Join-Path $env:LOCALAPPDATA 'Muelle\uninstall.exe' }
        if (Test-Path -LiteralPath $d) { Start-Process $d '/S' -Wait }
    } catch { Write-Registro "Muelle: $_" }
}
Write-Registro 'desinstalado'
exit 0
