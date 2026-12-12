# Ayudante de "mi-fondo".
# - Musica: recibe los clics de anterior / pausa / siguiente y se los pasa a
#   Windows, que controla Spotify (o lo que este sonando). Tambien dice por donde
#   va la cancion y la adelanta o atrasa.
# - Salida de audio: abre el panel de sonido de Windows (el mismo de Win+Ctrl+V).
# - Fotos: dice que fotos hay en la carpeta "fotos" y guarda la que elijas
#   (y el modo) en guardado.json.
# - Apps: abre SOLO las apps de la cuadricula: las que agregaste en pantalla (estan
#   en guardado.json) o, si nunca la cambiaste, las de config.js. El fondo manda un
#   nombre; que abrir sale siempre de esa lista, nunca de la peticion. Lo agregado en
#   pantalla tiene que ser una app del menu Inicio: se comprueba al guardar y al abrir.
#   No abre documentos, carpetas ni enlaces, y no pasa parametros.
# - Fondos: dice que fotos hay en "fondos". Si hay alguna nueva, lanza
#   recortador\recortar.py, que crea su recorte en esta misma laptop.
# - Tus cosas viven en la carpeta "datos": guardado.json, fotos, fondos, iconos y recortes.
#   Las actualizaciones no la tocan. Solo escribe ahi.
# - Lo abre "Mi fondo.exe" (el icono junto al reloj), escondido. Si el icono se cierra
#   sin pulsar Salir, el ayudante lo vuelve a abrir.
# - Solo escucha dentro de esta laptop (localhost), no en la red.
# - Solo hace caso a paginas https://*.localhost, que es como Lively abre el fondo.
#   Las paginas web normales reciben un "no".

param([switch]$Bandeja)   # lo abrio "Mi fondo.exe": si ese se cierra, se vuelve a abrir

$ErrorActionPreference = 'Stop'
$puerto = 47615   # si lo cambias, cambialo tambien en script.js (AYUDANTE) y en Mi fondo.exe
$datos = Join-Path $PSScriptRoot 'datos'
foreach ($c in 'fotos', 'fondos', 'recortes', 'iconos') { $null = New-Item -ItemType Directory -Force -Path (Join-Path $datos $c) }
$exeBandeja = Join-Path $PSScriptRoot 'sistema\Mi fondo.exe'

Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]

function Wait-WinRT($operacion, [Type]$tipo) {
    $tarea = $asTask.MakeGenericMethod($tipo).Invoke($null, @($operacion))
    if (-not $tarea.Wait(3000)) { throw 'Windows no respondio a tiempo' }
    $tarea.Result
}

$gestor = Wait-WinRT ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) `
    ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])

function Get-Estado {
    $sesion = $gestor.GetCurrentSession()
    if ($null -eq $sesion) { return 'None' }
    [string]$sesion.GetPlaybackInfo().PlaybackStatus
}

# Estado, posicion y duracion (en segundos). duracion 0 = el reproductor no la dice.
function Get-Reproduccion {
    $r = [ordered]@{ estado = 'None'; app = ''; posicion = 0; duracion = 0; mover = $false; equipo = $env:COMPUTERNAME }
    $sesion = $gestor.GetCurrentSession()
    if ($null -ne $sesion) {
        $info = $sesion.GetPlaybackInfo()
        $tiempo = $sesion.GetTimelineProperties()
        $r.estado = [string]$info.PlaybackStatus
        $r.app = [string]$sesion.SourceAppUserModelId
        $inicio = $tiempo.StartTime.TotalSeconds
        $duracion = $tiempo.EndTime.TotalSeconds - $inicio
        if ($duracion -gt 0) {
            $posicion = $tiempo.Position.TotalSeconds - $inicio
            # Windows da la posicion de hace unos segundos: se le suma lo que ha pasado.
            if ($r.estado -eq 'Playing') {
                $ritmo = if ($info.PlaybackRate) { [double]$info.PlaybackRate } else { 1 }
                $posicion += ([DateTimeOffset]::Now - $tiempo.LastUpdatedTime).TotalSeconds * $ritmo
            }
            $r.duracion = [math]::Round($duracion, 2)
            $r.posicion = [math]::Round([math]::Max(0.0, [math]::Min([double]$posicion, [double]$duracion)), 2)
            $r.mover = [bool]$info.Controls.IsPlaybackPositionEnabled
        }
    }
    $r
}

# Adelanta o atrasa la cancion. Devuelve $false si el dato no es valido o no se puede.
function Set-Posicion($texto) {
    $segundos = ($texto | ConvertFrom-Json).segundos
    if ($segundos -isnot [int] -and $segundos -isnot [decimal] -and $segundos -isnot [double]) { return $false }
    $ahora = Get-Reproduccion
    if (-not $ahora.mover -or $segundos -lt 0 -or $segundos -gt $ahora.duracion) { return $false }
    $sesion = $gestor.GetCurrentSession()
    $marca = $sesion.GetTimelineProperties().StartTime.Ticks + [long]([double]$segundos * 1e7)
    if (-not (Wait-WinRT ($sesion.TryChangePlaybackPositionAsync($marca)) ([bool]))) { return $false }
    # Espera un momento a que el reproductor cuente su nueva posicion.
    for ($i = 0; $i -lt 10 -and [math]::Abs((Get-Reproduccion).posicion - $segundos) -gt 2; $i++) { Start-Sleep -Milliseconds 100 }
    $true
}

# Abre el panel de Windows para elegir bocinas o audifonos. Siempre las mismas teclas: Win+Ctrl+V.
function Show-SalidaAudio {
    # Ese panel existe desde Windows 11 22H2. En los anteriores se abre Configuracion > Sonido.
    if ([Environment]::OSVersion.Version.Build -lt 22621) { Start-Process 'ms-settings:sound'; return }
    if (-not ('MiFondo.Teclas' -as [type])) {
        Add-Type -Namespace MiFondo -Name Teclas -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte tecla, byte codigo, uint accion, UIntPtr extra);'
    }
    foreach ($t in 0x5B, 0x11, 0x56) { [MiFondo.Teclas]::keybd_event($t, 0, 0, [UIntPtr]::Zero) }
    foreach ($t in 0x56, 0x11, 0x5B) { [MiFondo.Teclas]::keybd_event($t, 0, 2, [UIntPtr]::Zero) }
}

function Send-Orden($orden) {
    $sesion = $gestor.GetCurrentSession()
    if ($null -eq $sesion) { return }
    $antes = Get-Estado
    $operacion = switch ($orden) {
        'anterior'  { $sesion.TrySkipPreviousAsync() }
        'pausa'     { $sesion.TryTogglePlayPauseAsync() }
        'siguiente' { $sesion.TrySkipNextAsync() }
    }
    $null = Wait-WinRT $operacion ([bool])
    # Espera un momento a que el reproductor cuente su nuevo estado.
    if ($orden -eq 'pausa') {
        for ($i = 0; $i -lt 10 -and (Get-Estado) -eq $antes; $i++) { Start-Sleep -Milliseconds 100 }
    }
}

$carpetaFotos = Join-Path $datos 'fotos'
$archivoGuardado = Join-Path $datos 'guardado.json'
$tiposFoto = '.jpg', '.jpeg', '.jfif', '.png', '.webp', '.avif', '.gif', '.bmp'

function Get-Fotos($carpeta = $carpetaFotos) {
    $archivos = @(Get-ChildItem -LiteralPath $carpeta -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending)
    @{
        fotos = @($archivos | Where-Object { $_.Extension -in $tiposFoto } | ForEach-Object { $_.Name })
        heic  = @($archivos | Where-Object { $_.Extension -in '.heic', '.heif' }).Count
    }
}

$carpetaFondos = Join-Path $datos 'fondos'
$indiceRecortes = Join-Path $datos 'recortes\indice.json'
$recortador = Join-Path $PSScriptRoot 'recortador\recortar.py'
$procesoRecorte = $null
$ultimoIntento = ''

# Lista de fondos y cuantos faltan por recortar. Si falta alguno, empieza a recortar.
function Get-Fondos {
    $fotos = (Get-Fotos $carpetaFondos).fotos
    $indice = $null
    if (Test-Path -LiteralPath $indiceRecortes) {
        try { $indice = [IO.File]::ReadAllText($indiceRecortes) | ConvertFrom-Json } catch { }
    }
    $faltan = @(foreach ($f in $fotos) {
        $a = Get-Item -LiteralPath (Join-Path $carpetaFondos $f)
        $huella = '{0}-{1}' -f $a.Length, ([DateTimeOffset]$a.LastWriteTimeUtc).ToUnixTimeSeconds()
        $dato = if ($indice) { $indice.PSObject.Properties[$f] }
        if (-not $dato -or $dato.Value.huella -ne $huella) { "$f $huella" }
    })
    $ocupado = $script:procesoRecorte -and -not $script:procesoRecorte.HasExited
    $intento = $faltan -join '|'
    $motivo = ''
    # Python propio del recortador: lo crea "Preparar recortador.cmd".
    $python = Join-Path $PSScriptRoot 'recortador\entorno\Scripts\python.exe'
    if ($faltan.Count -and -not (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'recortador\listo.txt'))) {
        $hayPython = Get-Command python.exe -All -ErrorAction SilentlyContinue | Where-Object { $_.Source -notlike '*\WindowsApps\*' }
        $motivo = if ($hayPython -or (Get-Command py.exe -ErrorAction SilentlyContinue)) { 'preparar' } else { 'python' }
    }
    # Si con estas mismas fotos ya fallo, no insiste.
    elseif ($faltan.Count -and -not $ocupado -and $intento -ne $script:ultimoIntento) {
        $script:ultimoIntento = $intento
        $script:procesoRecorte = Start-Process -FilePath $python -ArgumentList "-B `"$recortador`"" -WindowStyle Hidden -PassThru
        $ocupado = $true
        try { $script:procesoRecorte.PriorityClass = 'BelowNormal' } catch { }
    }
    @{ fotos = @($fotos); pendientes = $faltan.Count; recortando = [bool]$ocupado; motivo = $motivo }
}

# Guarda una eleccion. Devuelve $false si el dato no es valido.
function Save-Eleccion($texto) {
    $dato = $texto | ConvertFrom-Json
    if ($dato.clave -ceq 'apps') { return Save-Apps $dato }
    $valor = if ($dato.clave -cin 'diseno', 'ajustes') { $dato.valor } else { [string]$dato.valor }
    $valido = switch -CaseSensitive ([string]$dato.clave) {
        'modo'        { $valor -cin 'reloj', 'widgets' }
        'fotoGrande'  { $valor -in (Get-Fotos).fotos }
        'fotoMediana' { $valor -in (Get-Fotos).fotos }
        'diseno'      { $valor -is [pscustomobject] -and $texto.Length -lt 100000 }   # la pagina revisa cada dato al leerlo
        'ajustes'     { $valor -is [pscustomobject] -and $texto.Length -lt 100000 }
        default       { $false }
    }
    if (-not $valido) { return $false }
    Set-Guardado ([string]$dato.clave) $valor
    $true
}

function Get-Guardado {
    $todo = [ordered]@{}
    if (Test-Path -LiteralPath $archivoGuardado) {
        try {
            $viejo = [IO.File]::ReadAllText($archivoGuardado) | ConvertFrom-Json
            foreach ($p in $viejo.PSObject.Properties) { $todo[$p.Name] = $p.Value }
        } catch { }   # archivo danado: se empieza de nuevo
    }
    $todo
}
function Set-Guardado($clave, $valor) {
    $todo = Get-Guardado
    if ($null -eq $valor) { $todo.Remove($clave) } else { $todo[$clave] = $valor }
    [IO.File]::WriteAllText($archivoGuardado, (ConvertTo-Json $todo -Depth 8))
}

# Guarda la cuadricula de apps. Todas tienen que ser apps del menu Inicio o de config.js.
function Save-Apps($dato) {
    if ($null -eq $dato.valor) { Set-Guardado 'apps' $null; return $true }   # volver a config.js
    if ($dato.valor -isnot [array] -or $dato.valor.Count -gt 400) { return $false }
    $deConfig = @(Get-ListaApps | ForEach-Object { $_.Nombre })
    $antes = @((Get-Guardado)['apps'] | Where-Object { $_ } | ForEach-Object { [string]$_.id })   # si desinstalaste una, no impide guardar
    $vistos = @{}
    $lista = New-Object Collections.ArrayList
    foreach ($a in $dato.valor) {
        if ($a.nombre -isnot [string] -or $a.id -isnot [string] -or $a.nombre.Length -lt 1 -or $a.nombre.Length -gt 120) { return $false }
        # pagina: 0 = la zona de iconos de la primera pagina; 1, 2... = las paginas de apps que siguen
        $pagina = 0
        if ($null -ne $a.pagina) { if ($a.pagina -isnot [int] -and $a.pagina -isnot [long]) { return $false }; $pagina = [int]$a.pagina; if ($pagina -lt 0 -or $pagina -gt 30) { return $false } }
        if ($vistos.ContainsKey($a.nombre)) { return $false }
        $vistos[$a.nombre] = $true
        if ($a.id -eq '') { if ($a.nombre -cnotin $deConfig) { return $false } }
        elseif (-not (Test-AppMenu $a.id) -and $a.id -cnotin $antes) { return $false }
        $item = [ordered]@{ nombre = $a.nombre; id = $a.id }
        if ($pagina) { $item.pagina = $pagina }
        $null = $lista.Add($item)
    }
    Set-Guardado 'apps' $lista.ToArray()
    foreach ($a in $lista) {
        $archivo = Join-Path $carpetaIconos (Get-ArchivoIcono $a.nombre $a.id)
        if ($a.id -and -not (Test-Path -LiteralPath $archivo)) { try { Save-Icono "shell:AppsFolder\$($a.id)" $archivo } catch { } }
    }
    $true
}

$carpetaIconos = Join-Path $datos 'iconos'

# Lee la lista "apps: [ ... ]" de config.js (cada vez, para ver los cambios al momento).
# Manda la de datos\config.js si existe y tiene lista; si no, la que trae el programa.
function Get-ListaApps {
    foreach ($archivo in (Join-Path $datos 'config.js'), (Join-Path $PSScriptRoot 'config.js')) {
        if (-not (Test-Path -LiteralPath $archivo)) { continue }
        $lista = @(Read-ListaApps ([IO.File]::ReadAllText($archivo)))
        if ($lista.Count) { return $lista }
    }
}
function Read-ListaApps($texto) {
    $texto = $texto -replace '(?s)/\*.*?\*/', ''            # comentarios /* */
    $texto = $texto -replace '(?m)^\s*//.*$', ''            # lineas desactivadas con //
    $texto = $texto -replace '(?m)\s//[^"\r\n]*$', ''       # comentarios al final de la linea
    $bloque = [regex]::Match($texto, '(?ms)^\s*apps\s*:\s*\[(.*?)^\s*\]')
    if (-not $bloque.Success) { return }
    foreach ($m in [regex]::Matches($bloque.Groups[1].Value, '\{[^{}]*\}')) {
        $nombre = [regex]::Match($m.Value, '\bnombre\s*:\s*"([^"]+)"')
        $ruta = [regex]::Match($m.Value, '\bruta\s*:\s*"([^"]+)"')
        if ($nombre.Success -and $ruta.Success) {
            [pscustomobject]@{
                Nombre = $nombre.Groups[1].Value
                Ruta   = $ruta.Groups[1].Value.Trim().Replace('\\', '\').Replace('/', '\')
            }
        }
    }
}

# Convierte la ruta en algo que Windows sabe abrir. $null si no existe o no es una aplicacion.
# Puede llevar varios nombres separados por | : vale el primero que exista.
function Resolve-App($ruta, [switch]$sinReleer) {
    foreach ($vuelta in 1, 2) {
        foreach ($opcion in $ruta.Split('|')) {
            $opcion = $opcion.Trim()
            if ($opcion -match '^[A-Za-z]:\\') {
                if ($opcion -match '\.exe$' -and (Test-Path -LiteralPath $opcion -PathType Leaf)) { return (Get-Item -LiteralPath $opcion).FullName }
            }
            elseif ($opcion.Length -gt 4 -and $opcion.EndsWith('*')) {      # "Adobe Photoshop 2*": la version mas nueva
                $inicio = $opcion.TrimEnd('*')
                $nombre = $menuInicio.Keys | Where-Object { $_.StartsWith($inicio, [StringComparison]::OrdinalIgnoreCase) } | Sort-Object -Descending | Select-Object -First 1
                if ($nombre) { return $menuInicio[$nombre] }
            }
            elseif ($menuInicio.ContainsKey($opcion)) { return $menuInicio[$opcion] }
        }
        # Si es una app recien instalada, se vuelve a leer el menu Inicio.
        if ($sinReleer -or ((Get-Date) - $script:menuLeido).TotalSeconds -le 20) { return $null }
        Update-MenuInicio
    }
}

# Que apps de la lista estan instaladas. Lo apunta para que el fondo lo sepa al arrancar.
function Get-AppsInstaladas {
    if (((Get-Date) - $script:menuLeido).TotalMinutes -gt 10) { Update-MenuInicio }
    $hay = @(Get-ListaApps | Where-Object { $null -ne (Resolve-App $_.Ruta -sinReleer) } | ForEach-Object { $_.Nombre })
    $json = ConvertTo-Json @{ apps = $hay }
    [IO.File]::WriteAllText((Join-Path $datos 'apps-instaladas.json'), $json)
    $json
}

# Las apps que se pueden abrir: la cuadricula guardada o, si no hay, la lista de config.js.
function Get-AppsPermitidas {
    $todo = Get-Guardado
    $deConfig = @(Get-ListaApps)
    if (-not $todo.Contains('apps')) { return $deConfig }
    foreach ($a in $todo['apps']) {
        if ($a.id) { [pscustomobject]@{ Nombre = [string]$a.nombre; Id = [string]$a.id } }
        else { $deConfig | Where-Object { $_.Nombre -ceq $a.nombre } | Select-Object -First 1 }
    }
}

# $true si ese identificador es de una app del menu Inicio.
function Test-AppMenu([string]$id) {
    if (-not $menuApps.Contains($id) -and ((Get-Date) - $script:menuLeido).TotalSeconds -gt 20) { Update-MenuInicio }
    $menuApps.Contains($id)
}

function Get-ArchivoIcono($nombre, $id) {
    if ($id) { 'app_' + ($id -replace '[^A-Za-z0-9_.-]', '_') + '.png' } else { ($nombre -replace '[\\/:*?"<>|]', '_') + '.png' }
}

# Todas las apps del menu Inicio, para elegir. deConfig = como se llama esa app en config.js.
function Get-MenuApps {
    if (((Get-Date) - $script:menuLeido).TotalSeconds -gt 60) { Update-MenuInicio }
    $deConfig = @{}
    foreach ($a in Get-ListaApps) {
        $destino = Resolve-App $a.Ruta -sinReleer
        if ($destino) { $deConfig[$destino] = @($deConfig[$destino]) + $a.Nombre }
    }
    @{ apps = @(foreach ($id in @($menuApps.Keys)) {
        @{ id = $id; nombre = $menuApps[$id]; deConfig = @($deConfig["shell:AppsFolder\$id"] | Where-Object { $_ }) }
    }) }
}

# Leer el menu Inicio tarda unos segundos: se hace una vez y se recuerda.
$menuInicio = @{}      # nombre -> que abrir
$menuApps = [ordered]@{}   # identificador -> nombre
$menuLeido = [datetime]::MinValue
# En el menu Inicio tambien hay enlaces, documentos y carpetas: esos no.
function Test-EsApp($id, $apunta, $parametros) {
    if (-not $id -or $id -match '://' -or ($id -match '\\' -and $id -notmatch '\.exe$')) { return $false }
    if (-not $apunta) { return $id -match '^[^\\]+![^\\]+$' }                # app de la Store
    if ($apunta -like '::{*') { return $id -like 'Microsoft.Windows.*' }    # Explorador, Panel de control
    if ($apunta -notmatch '\.exe$') { return $false }
    if ($apunta -match '\\explorer\.exe$' -and $parametros) { return $false }   # acceso directo a una carpeta
    # Un programa al que se le pasa una pagina web o un documento es un enlace, no una app.
    $parametros -notmatch '://|\.(docx?|xlsx?|pptx?|pdf|txt|rtf|html?|chm|url|lnk|jpe?g|png|mp[34])\b'
}
function Update-MenuInicio {
    $menuInicio.Clear()
    $menuApps.Clear()
    $shell = New-Object -ComObject Shell.Application
    foreach ($item in $shell.NameSpace('shell:AppsFolder').Items()) {
        $nombre = [string]$item.Name
        $id = [string]$item.Path
        $apunta = [string]$item.ExtendedProperty('System.Link.TargetParsingPath')
        if (-not (Test-EsApp $id $apunta ([string]$item.ExtendedProperty('System.Link.Arguments')))) { continue }
        if (-not $menuApps.Contains($id)) { $menuApps.Add($id, $nombre) }
        $nombre = $nombre.Replace('/', '\')
        if (-not $menuInicio.ContainsKey($nombre)) { $menuInicio[$nombre] = "shell:AppsFolder\$id" }
    }
    $script:menuLeido = Get-Date
}
# Saca el icono real de la app en 256 x 256 y lo guarda como PNG.
function Initialize-Icono {
    if (-not ('MiFondo.Icono' -as [type])) {
        Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
namespace MiFondo {
  [ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IShellItemImageFactory { [PreserveSig] int GetImage(SIZE size, int flags, out IntPtr hbm); }
  [StructLayout(LayoutKind.Sequential)] struct SIZE { public int cx, cy; }
  [StructLayout(LayoutKind.Sequential)] struct BMI {
    public int biSize, biWidth, biHeight; public short biPlanes, biBitCount;
    public int biCompression, biSizeImage, biXPels, biYPels, biClrUsed, biClrImportant, c0, c1, c2, c3;
  }
  public static class Icono {
    [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
    static extern void SHCreateItemFromParsingName(string path, IntPtr bc, [In] ref Guid iid, [MarshalAs(UnmanagedType.Interface)] out IShellItemImageFactory f);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr h);
    [DllImport("gdi32.dll")] static extern int GetDIBits(IntPtr dc, IntPtr hbm, uint start, uint lines, IntPtr bits, ref BMI bmi, uint usage);
    [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr w);
    [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr w, IntPtr dc);
    public static void Guardar(string origen, string archivo, int lado) { System.IO.File.WriteAllBytes(archivo, Sacar(origen, lado)); }
    public static byte[] Sacar(string origen, int lado) {
      Guid iid = typeof(IShellItemImageFactory).GUID;
      IShellItemImageFactory f;
      SHCreateItemFromParsingName(origen, IntPtr.Zero, ref iid, out f);
      IntPtr hbm;
      SIZE s; s.cx = lado; s.cy = lado;
      Marshal.ThrowExceptionForHR(f.GetImage(s, 4, out hbm)); // 4 = solo el icono
      try {
        using (Bitmap bmp = new Bitmap(lado, lado, PixelFormat.Format32bppPArgb)) {
          BitmapData d = bmp.LockBits(new Rectangle(0, 0, lado, lado), ImageLockMode.WriteOnly, bmp.PixelFormat);
          BMI b = new BMI();
          b.biSize = 40; b.biWidth = lado; b.biHeight = -lado; b.biPlanes = 1; b.biBitCount = 32;
          IntPtr dc = GetDC(IntPtr.Zero);
          int n = GetDIBits(dc, hbm, 0, (uint)lado, d.Scan0, ref b, 0);
          ReleaseDC(IntPtr.Zero, dc);
          bmp.UnlockBits(d);
          if (n == 0) throw new Exception("sin imagen");
          if (lado > 48 && EsMarco(bmp, lado)) return Sacar(origen, 48);
          using (var m = new System.IO.MemoryStream()) { bmp.Save(m, ImageFormat.Png); return m.ToArray(); }
        }
      } finally { DeleteObject(hbm); }
    }
    // Las apps viejas solo traen un icono pequeno, y Windows lo pone diminuto dentro de un marco:
    // hay algo en el centro y una franja vacia alrededor. Entonces se pide en pequeno, sin marco.
    static bool EsMarco(Bitmap b, int lado) {
      for (int i = lado / 16; i < lado - lado / 16; i += 2)
        foreach (int k in new int[] { lado / 16, lado / 8, lado / 5 })
          if (i >= k && i < lado - k && (b.GetPixel(i, k).A > 8 || b.GetPixel(i, lado - 1 - k).A > 8 || b.GetPixel(k, i).A > 8 || b.GetPixel(lado - 1 - k, i).A > 8)) return false;
      return true;
    }
  }
}
'@
    }
}
function Save-Icono($destino, $archivo) {
    Initialize-Icono
    $null = New-Item -ItemType Directory -Force -Path $carpetaIconos
    [MiFondo.Icono]::Guardar($destino, $archivo, 256)
}

# Atiende "abrir" e "icono". Devuelve el codigo de respuesta.
function Invoke-App($accion, $texto) {
    $nombre = [string]($texto | ConvertFrom-Json).nombre
    $app = Get-AppsPermitidas | Where-Object { $_.Nombre -ceq $nombre } | Select-Object -First 1
    if ($null -eq $app) { return 403 }                      # no esta en la lista
    $destino = if ($app.Id) { if (Test-AppMenu $app.Id) { "shell:AppsFolder\$($app.Id)" } } else { Resolve-App $app.Ruta }
    if ($null -eq $destino) { return 404 }                  # no existe o no es una app
    if ($accion -eq 'icono') {
        Save-Icono $destino (Join-Path $carpetaIconos (Get-ArchivoIcono $app.Nombre $app.Id))
    }
    else { Start-Process -FilePath $destino }
    204
}

# Lo que pide el icono de la bandeja (abrir Ajustes...). El fondo lo recoge al preguntar el estado.
$pendiente = ''
$procesoElegir = $null
$archivoElegidas = Join-Path $datos 'elegidas.json'

# "+ Agregar foto": abre la ventana de Windows para elegir imagenes (la muestra Mi fondo.exe).
# Preparar el recortador (Ajustes > Profundidad): se hace escondido y se apunta por donde va.
$procesoPreparar = $null
$estadoPreparar = Join-Path $datos 'recortador-estado.json'
function Get-Preparar {
    $r = [ordered]@{ listo = Test-Path -LiteralPath (Join-Path $PSScriptRoot 'recortador\listo.txt'); trabajando = $false; paso = ''; error = ''; sinPython = $false }
    $r.trabajando = [bool]($script:procesoPreparar -and -not $script:procesoPreparar.HasExited)
    if (Test-Path -LiteralPath $estadoPreparar) {
        try {
            $e = [IO.File]::ReadAllText($estadoPreparar) | ConvertFrom-Json
            $r.paso = [string]$e.paso; $r.error = [string]$e.error; $r.sinPython = [bool]$e.sinPython
        } catch { }
    }
    if ($r.trabajando) { $r.error = ''; $r.sinPython = $false }
    $r
}
function Start-Preparar {
    if ($script:procesoPreparar -and -not $script:procesoPreparar.HasExited) { return }
    Remove-Item -LiteralPath $estadoPreparar -ErrorAction SilentlyContinue
    $guion = Join-Path $PSScriptRoot 'sistema\preparar-recortador.ps1'
    $script:procesoPreparar = Start-Process powershell.exe -WindowStyle Hidden -PassThru -ArgumentList (
        "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$guion`" -Estado `"$estadoPreparar`"")
}

# ---------- Actualizaciones ----------
# Una vez al dia mira si hay una version nueva en el repositorio de Mi fondo (GitHub).
# NUNCA instala sola: solo avisa. Instalar lo hace sistema\actualizar.ps1 cuando la persona lo pide,
# y ese comprueba la firma antes.
$archivoActualizacion = Join-Path $datos 'actualizacion.json'
$estadoActualizar = Join-Path $datos 'actualizacion-estado.json'
$procesoActualizar = $null
$ultimoIntento = [datetime]::MinValue
function Get-VersionActual {
    try { [version]([IO.File]::ReadAllText((Join-Path $PSScriptRoot 'version.txt')).Trim()) } catch { [version]'0.0' }
}
function Get-Repositorio {
    try {
        $r = [string]([IO.File]::ReadAllText((Join-Path $PSScriptRoot 'sistema\actualizacion.json')) | ConvertFrom-Json).repositorio
        if ($r -match '^[A-Za-z0-9-]+/mi-fondo$') { return $r }
    } catch { }
    ''
}
function Get-InfoActualizacion {
    try { [IO.File]::ReadAllText($archivoActualizacion) | ConvertFrom-Json } catch { $null }
}
function Test-Actualizacion {
    $repo = Get-Repositorio
    if (-not $repo) { return [ordered]@{ sinRepositorio = $true; hay = $false } }
    $script:ultimoIntento = Get-Date
    $pedido = [Net.HttpWebRequest]::Create("https://api.github.com/repos/$repo/releases/latest")
    $pedido.UserAgent = 'MiFondo-actualizador'
    $pedido.Accept = 'application/vnd.github+json'
    $pedido.Timeout = 15000
    $lector = New-Object IO.StreamReader($pedido.GetResponse().GetResponseStream(), [Text.Encoding]::UTF8)
    $r = $lector.ReadToEnd() | ConvertFrom-Json
    $lector.Close()
    $version = ([string]$r.tag_name).TrimStart('v', 'V')
    $prefijo = "https://github.com/$repo/releases/download/"
    $exe = $r.assets | Where-Object { $_.name -eq 'Instalar-Mi-fondo.exe' } | Select-Object -First 1
    $firma = $r.assets | Where-Object { $_.name -eq 'Instalar-Mi-fondo.exe.firma' } | Select-Object -First 1
    $viejo = Get-InfoActualizacion
    $info = [ordered]@{ revisado = (Get-Date).ToString('o'); version = ''; url = ''; firmaUrl = ''; notas = ''; pospuestaHasta = '' }
    if ($viejo -and $viejo.pospuestaHasta) { $info.pospuestaHasta = [string]$viejo.pospuestaHasta }
    if ($version -match '^\d+(\.\d+){1,3}$' -and $exe -and $firma -and
        ([string]$exe.browser_download_url).StartsWith($prefijo) -and ([string]$firma.browser_download_url).StartsWith($prefijo)) {
        $info.version = $version
        $info.url = [string]$exe.browser_download_url
        $info.firmaUrl = [string]$firma.browser_download_url
        $notas = [string]$r.body
        $info.notas = $notas.Substring(0, [Math]::Min(600, $notas.Length))
    }
    [IO.File]::WriteAllText($archivoActualizacion, (ConvertTo-Json $info))
    Get-EstadoActualizacion
}
function Get-EstadoActualizacion {
    $info = Get-InfoActualizacion
    $actual = Get-VersionActual
    $r = [ordered]@{ actual = [string]$actual; version = ''; hay = $false; notas = ''; revisado = ''; sinRepositorio = -not (Get-Repositorio)
                     trabajando = [bool]($script:procesoActualizar -and -not $script:procesoActualizar.HasExited); paso = ''; error = '' }
    if ($info -and $info.version) {
        $r.version = [string]$info.version; $r.notas = [string]$info.notas; $r.revisado = [string]$info.revisado
        try { $r.hay = [version]$info.version -gt $actual } catch { }
    }
    if (Test-Path -LiteralPath $estadoActualizar) {
        try { $e = [IO.File]::ReadAllText($estadoActualizar) | ConvertFrom-Json; $r.paso = [string]$e.paso; $r.error = [string]$e.error } catch { }
    }
    $r
}
# Para el aviso del escritorio: la version nueva, si la hay y no se pulso "Mas tarde" hace poco.
function Get-AvisoActualizacion {
    $e = Get-EstadoActualizacion
    if (-not $e.hay -or $e.trabajando) { return '' }
    $info = Get-InfoActualizacion
    try { if ($info.pospuestaHasta -and [datetime]$info.pospuestaHasta -gt (Get-Date)) { return '' } } catch { }
    $e.version
}
function Invoke-Actualizacion($texto) {
    $d = $texto | ConvertFrom-Json
    if ($d.buscar -eq $true) {
        $r = Test-Actualizacion
        if ($r.hay) { $script:pendiente = 'actualizacion' }
        return $r
    }
    if ($d.posponer -eq $true) {
        $info = Get-InfoActualizacion
        if ($info) { $info.pospuestaHasta = (Get-Date).AddDays(1).ToString('o'); [IO.File]::WriteAllText($archivoActualizacion, (ConvertTo-Json $info)) }
        return Get-EstadoActualizacion
    }
    if ($d.instalar -eq $true) {
        $e = Get-EstadoActualizacion
        $info = Get-InfoActualizacion
        if (-not $e.hay -or $e.trabajando) { return $e }
        Remove-Item -LiteralPath $estadoActualizar -ErrorAction SilentlyContinue
        $guion = Join-Path $PSScriptRoot 'sistema\actualizar.ps1'
        $script:procesoActualizar = Start-Process powershell.exe -WindowStyle Hidden -PassThru -ArgumentList (
            "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$guion`" -Repositorio `"$(Get-Repositorio)`" -Version `"$($info.version)`"" +
            " -Url `"$($info.url)`" -FirmaUrl `"$($info.firmaUrl)`" -Estado `"$estadoActualizar`"")
        return Get-EstadoActualizacion
    }
    Get-EstadoActualizacion
}

function Start-Elegir($texto) {
    $para = [string]($texto | ConvertFrom-Json).para
    if ($para -cnotin 'fotos', 'fondos') { return 400 }
    if ($script:procesoElegir -and -not $script:procesoElegir.HasExited) { return 409 }   # ya hay una abierta
    if (Test-Path -LiteralPath $archivoElegidas) { Remove-Item -LiteralPath $archivoElegidas -Force }
    $script:procesoElegir = Start-Process -FilePath $exeBandeja -ArgumentList '--elegir', $para -PassThru
    204
}
function Get-Elegir {
    $r = [ordered]@{ abierto = [bool]($script:procesoElegir -and -not $script:procesoElegir.HasExited); resultado = $null }
    if (-not $r.abierto -and (Test-Path -LiteralPath $archivoElegidas)) {
        try { $r.resultado = [IO.File]::ReadAllText($archivoElegidas) | ConvertFrom-Json } catch { }
    }
    $r
}

# Si el icono de la bandeja se cierra sin pulsar Salir (o lo cierra Windows), se vuelve a abrir.
function Test-Bandeja {
    if (-not $Bandeja -or -not (Test-Path -LiteralPath $exeBandeja)) { return }
    $abierta = Get-Process -Name 'Mi fondo' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exeBandeja }
    if (-not $abierta) { Start-Process explorer.exe "`"$exeBandeja`"" }
}

function Send-Json($respuesta, $objeto) {
    $bytes = [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json $objeto -Depth 6 -Compress))
    $respuesta.ContentType = 'application/json'
    $respuesta.OutputStream.Write($bytes, 0, $bytes.Length)
}

$servidor = New-Object System.Net.HttpListener
$servidor.Prefixes.Add("http://localhost:$puerto/")
try { $servidor.Start() } catch { exit }   # ya estaba abierto
try { Update-MenuInicio; $null = Get-AppsInstaladas } catch { }   # si falla, se reintenta al abrir una app

$siguienteRepaso = Get-Date
$espera = $null
while ($servidor.IsListening) {
    # Espera peticiones; cada 30 s hace un repaso corto aunque nadie pregunte.
    if (-not $espera) { $espera = $servidor.BeginGetContext($null, $null) }
    if ((Get-Date) -ge $siguienteRepaso) {
        $siguienteRepaso = (Get-Date).AddSeconds(30)
        try { Test-Bandeja } catch { }
        # Una vez al dia (si falla, se reintenta a la hora)
        try {
            $info = Get-InfoActualizacion
            $hace = if ($info -and $info.revisado) { (Get-Date) - [datetime]$info.revisado } else { [timespan]::MaxValue }
            if ((Get-Repositorio) -and $hace.TotalHours -ge 24 -and ((Get-Date) - $ultimoIntento).TotalHours -ge 1) { $null = Test-Actualizacion }
        } catch { }
    }
    if (-not $espera.AsyncWaitHandle.WaitOne(30000)) { continue }
    try { $contexto = $servidor.EndGetContext($espera) } catch { $espera = $null; continue }
    $espera = $null
    $pedido = $contexto.Request
    $respuesta = $contexto.Response
    try {
        $origen = [string]$pedido.Headers['Origin']
        if ($origen -notmatch '^https://[a-z0-9-]+\.localhost$') {
            $respuesta.StatusCode = 403
        }
        else {
            $respuesta.AddHeader('Access-Control-Allow-Origin', $origen)
            $respuesta.AddHeader('Cache-Control', 'no-store')
            $ruta = $pedido.Url.AbsolutePath.Trim('/')
            if ($pedido.HttpMethod -eq 'OPTIONS') {
                $respuesta.AddHeader('Access-Control-Allow-Methods', 'GET, POST')
                $respuesta.AddHeader('Access-Control-Allow-Private-Network', 'true')
                $respuesta.StatusCode = 204
            }
            elseif (($pedido.HttpMethod -eq 'GET' -and $ruta -eq 'estado') -or
                    ($pedido.HttpMethod -eq 'POST' -and $ruta -in 'anterior', 'pausa', 'siguiente')) {
                if ($ruta -ne 'estado') { Send-Orden $ruta }
                $r = Get-Reproduccion
                if ($ruta -eq 'estado' -and $pendiente) { $r.pedido = $pendiente; $pendiente = '' }
                if ($ruta -eq 'estado') { try { $v = Get-AvisoActualizacion; if ($v) { $r.actualizacion = $v } } catch { } }
                Send-Json $respuesta $r
            }
            elseif ($pedido.HttpMethod -eq 'POST' -and $ruta -eq 'posicion') {
                $lector = New-Object IO.StreamReader($pedido.InputStream, [Text.Encoding]::UTF8)
                if (Set-Posicion $lector.ReadToEnd()) {
                    $bytes = [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json (Get-Reproduccion) -Compress))
                    $respuesta.ContentType = 'application/json'
                    $respuesta.OutputStream.Write($bytes, 0, $bytes.Length)
                }
                else { $respuesta.StatusCode = 400 }
            }
            elseif ($pedido.HttpMethod -eq 'POST' -and $ruta -eq 'pedir') {
                $lector = New-Object IO.StreamReader($pedido.InputStream, [Text.Encoding]::UTF8)
                $que = [string]($lector.ReadToEnd() | ConvertFrom-Json).que
                if ($que -cin 'ajustes', 'fotos', 'recargar', 'actualizacion') { $script:pendiente = $que; $respuesta.StatusCode = 204 }
                else { $respuesta.StatusCode = 400 }
            }
            elseif ($pedido.HttpMethod -eq 'POST' -and $ruta -eq 'avisos-prueba') {
                # Ajustes > Vidrio: el icono de Mi fondo muestra arriba un aviso de ejemplo con este vidrio
                $lector = New-Object IO.StreamReader($pedido.InputStream, [Text.Encoding]::UTF8)
                $d = $null; try { $d = $lector.ReadToEnd() | ConvertFrom-Json } catch { }
                $tr = $null; $de = $null
                if ($d) { $tr = $d.transparencia -as [double]; $de = $d.desenfoque -as [double] }
                if ($null -eq $tr -or $null -eq $de -or [math]::Abs($tr) -gt 1 -or [math]::Abs($de) -gt 1) { $respuesta.StatusCode = 400 }
                else {
                    $texto = '{"transparencia":' + $tr.ToString([Globalization.CultureInfo]::InvariantCulture) + ',"desenfoque":' + $de.ToString([Globalization.CultureInfo]::InvariantCulture) + '}'
                    [IO.File]::WriteAllText((Join-Path $datos 'avisos-prueba.json'), $texto)
                    $respuesta.StatusCode = 204
                }
            }
            elseif ($pedido.HttpMethod -eq 'POST' -and $ruta -eq 'monton-zona') {
                # Donde esta el monton de avisos en la pantalla (en pixeles): el icono de Mi fondo pasa ahi
                # la ruedita del mouse, el touchpad y el dedo como "subir / bajar". Solo cuatro numeros.
                $lector = New-Object IO.StreamReader($pedido.InputStream, [Text.Encoding]::UTF8)
                $d = $null; try { $d = $lector.ReadToEnd() | ConvertFrom-Json } catch { }
                $n = @(); if ($d) { $n = @('x', 'y', 'w', 'h' | ForEach-Object { $d.$_ -as [int] }) }
                if ($n.Count -ne 4 -or ($n | Where-Object { $null -eq $_ -or $_ -lt -20000 -or $_ -gt 20000 })) { $respuesta.StatusCode = 400 }
                else {
                    [IO.File]::WriteAllText((Join-Path $datos 'monton-zona.json'), ('{{"x":{0},"y":{1},"w":{2},"h":{3}}}' -f $n[0], $n[1], [math]::Max(0, $n[2]), [math]::Max(0, $n[3])))
                    $respuesta.StatusCode = 204
                }
            }
            elseif ($ruta -eq 'centro' -and $pedido.HttpMethod -in 'GET', 'POST') {
                # Centro de control: se carga la primera vez que se abre (no gasta nada antes)
                if (-not $centroListo) { . (Join-Path $PSScriptRoot 'centro.ps1'); $centroListo = $true }
                if ($pedido.HttpMethod -eq 'GET') { Send-Json $respuesta (Get-Centro) }
                else {
                    $lector = New-Object IO.StreamReader($pedido.InputStream, [Text.Encoding]::UTF8)
                    $respuesta.StatusCode = Invoke-Centro $lector.ReadToEnd()
                }
            }
            elseif ($ruta -eq 'recortador' -and $pedido.HttpMethod -in 'GET', 'POST') {
                if ($pedido.HttpMethod -eq 'POST') { Start-Preparar }
                Send-Json $respuesta (Get-Preparar)
            }
            elseif ($ruta -eq 'actualizacion' -and $pedido.HttpMethod -in 'GET', 'POST') {
                try {
                    if ($pedido.HttpMethod -eq 'GET') { Send-Json $respuesta (Get-EstadoActualizacion) }
                    else {
                        $lector = New-Object IO.StreamReader($pedido.InputStream, [Text.Encoding]::UTF8)
                        Send-Json $respuesta (Invoke-Actualizacion $lector.ReadToEnd())
                    }
                } catch { $respuesta.StatusCode = 502 }   # sin internet o GitHub no responde
            }
            elseif ($pedido.HttpMethod -eq 'POST' -and $ruta -eq 'elegir') {
                $lector = New-Object IO.StreamReader($pedido.InputStream, [Text.Encoding]::UTF8)
                $respuesta.StatusCode = Start-Elegir $lector.ReadToEnd()
            }
            elseif ($pedido.HttpMethod -eq 'GET' -and $ruta -eq 'elegir') { Send-Json $respuesta (Get-Elegir) }
            elseif ($pedido.HttpMethod -eq 'POST' -and $ruta -eq 'salir') {
                $respuesta.StatusCode = 204
                $respuesta.Close()
                $servidor.Stop()
                break
            }
            elseif ($pedido.HttpMethod -eq 'POST' -and $ruta -eq 'salida') {
                Show-SalidaAudio
                $respuesta.StatusCode = 204
            }
            elseif ($pedido.HttpMethod -eq 'GET' -and $ruta -eq 'fotos') {
                $bytes = [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json (Get-Fotos)))
                $respuesta.ContentType = 'application/json'
                $respuesta.OutputStream.Write($bytes, 0, $bytes.Length)
            }
            elseif ($pedido.HttpMethod -eq 'GET' -and $ruta -eq 'apps') {
                $bytes = [Text.Encoding]::UTF8.GetBytes((Get-AppsInstaladas))
                $respuesta.ContentType = 'application/json'
                $respuesta.OutputStream.Write($bytes, 0, $bytes.Length)
            }
            elseif ($pedido.HttpMethod -eq 'GET' -and $ruta -eq 'fondos') {
                $bytes = [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json (Get-Fondos)))
                $respuesta.ContentType = 'application/json'
                $respuesta.OutputStream.Write($bytes, 0, $bytes.Length)
            }
            elseif ($pedido.HttpMethod -eq 'GET' -and $ruta -eq 'menu') {
                $bytes = [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json (Get-MenuApps) -Depth 5 -Compress))
                $respuesta.ContentType = 'application/json'
                $respuesta.OutputStream.Write($bytes, 0, $bytes.Length)
            }
            elseif ($pedido.HttpMethod -eq 'POST' -and $ruta -eq 'vista') {      # el icono de una app del menu Inicio
                $lector = New-Object IO.StreamReader($pedido.InputStream, [Text.Encoding]::UTF8)
                $id = [string]($lector.ReadToEnd() | ConvertFrom-Json).id
                if (Test-AppMenu $id) {
                    Initialize-Icono
                    $bytes = [MiFondo.Icono]::Sacar("shell:AppsFolder\$id", 256)
                    # se guarda para la Biblioteca de apps: la proxima vez sale al momento
                    try { $null = New-Item -ItemType Directory -Force -Path $carpetaIconos; $f = Join-Path $carpetaIconos (Get-ArchivoIcono '' $id); if (-not (Test-Path -LiteralPath $f)) { [IO.File]::WriteAllBytes($f, $bytes) } } catch { }
                    $respuesta.ContentType = 'image/png'
                    $respuesta.OutputStream.Write($bytes, 0, $bytes.Length)
                }
                else { $respuesta.StatusCode = 404 }
            }
            elseif ($pedido.HttpMethod -eq 'POST' -and $ruta -eq 'avisos') {
                # El monton de avisos (modo reloj): borrar, borrar todas o abrir la app de uno.
                # Solo se pasa la orden al icono de Mi fondo, que es quien tiene los avisos.
                $lector = New-Object IO.StreamReader($pedido.InputStream, [Text.Encoding]::UTF8)
                $d = $null; try { $d = $lector.ReadToEnd() | ConvertFrom-Json } catch { }
                $orden = $null
                $bueno = { param($x) $x -is [string] -and $x -match '^[a-f0-9]{16}$' }
                if ($d -and $d.accion -ceq 'todas') { $orden = [ordered]@{ accion = 'todas' } }
                elseif ($d -and $d.accion -ceq 'abrir' -and (& $bueno $d.id)) { $orden = [ordered]@{ accion = 'abrir'; id = $d.id } }
                elseif ($d -and $d.accion -ceq 'borrar' -and $d.ids -is [array] -and $d.ids.Count -ge 1 -and $d.ids.Count -le 60 -and -not ($d.ids | Where-Object { -not (& $bueno $_) })) { $orden = [ordered]@{ accion = 'borrar'; ids = @($d.ids) } }
                if (-not $orden) { $respuesta.StatusCode = 400 }
                else {
                    $carpetaOrdenes = Join-Path $datos 'avisos-ordenes'
                    $null = New-Item -ItemType Directory -Force -Path $carpetaOrdenes
                    $nombre = '{0:D19}-{1}.json' -f [DateTime]::UtcNow.Ticks, (Get-Random -Maximum 99999)
                    [IO.File]::WriteAllText((Join-Path $carpetaOrdenes "$nombre.tmp"), (ConvertTo-Json $orden -Compress))
                    Move-Item -LiteralPath (Join-Path $carpetaOrdenes "$nombre.tmp") (Join-Path $carpetaOrdenes $nombre)
                    $respuesta.StatusCode = 204
                }
            }
            elseif ($pedido.HttpMethod -eq 'POST' -and $ruta -eq 'abrir-menu') {
                # Biblioteca de apps: abre una app del menu Inicio (solo aplicaciones: ni documentos, ni carpetas, ni enlaces)
                $lector = New-Object IO.StreamReader($pedido.InputStream, [Text.Encoding]::UTF8)
                $id = $null; try { $id = [string]($lector.ReadToEnd() | ConvertFrom-Json).id } catch { }
                if ($id -and (Test-AppMenu $id)) { Start-Process -FilePath "shell:AppsFolder\$id"; $respuesta.StatusCode = 204 }
                else { $respuesta.StatusCode = 404 }
            }
            elseif ($pedido.HttpMethod -eq 'POST' -and $ruta -eq 'guardar') {
                $lector = New-Object IO.StreamReader($pedido.InputStream, [Text.Encoding]::UTF8)
                if (Save-Eleccion $lector.ReadToEnd()) { $respuesta.StatusCode = 204 } else { $respuesta.StatusCode = 400 }
            }
            elseif ($pedido.HttpMethod -eq 'POST' -and $ruta -in 'abrir', 'icono') {
                $lector = New-Object IO.StreamReader($pedido.InputStream, [Text.Encoding]::UTF8)
                $respuesta.StatusCode = Invoke-App $ruta $lector.ReadToEnd()
            }
            else { $respuesta.StatusCode = 404 }
        }
    }
    catch { try { $respuesta.StatusCode = 500 } catch { } }
    finally { try { $respuesta.Close() } catch { } }
}
