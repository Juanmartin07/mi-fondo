# Centro de control: lo usa ayudante.ps1. Solo hace estas acciones, ninguna otra:
#   wifi, bluetooth, avion, zona (compartir internet), brillo, volumen, silencio, noMolestar,
#   abrir: calculadora, camara, reloj, enfoque (Configuracion de No molestar), ahorro, proyectar, recortar,
#   energia: suspender, reiniciar, apagar (solo con confirmo = "si").
# Lo que Windows no deja cambiar desde fuera abre su panel de Windows.
# Con la variable MIFONDO_PRUEBA = 1 las de energia solo se apuntan, no se hacen.

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
namespace MiFondo {
  [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class EnumeradorCom { }
  [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceEnumerator {
    [PreserveSig] int EnumAudioEndpoints(int flujo, int estado, out IntPtr lista);
    [PreserveSig] int GetDefaultAudioEndpoint(int flujo, int papel, out IMMDevice disp);
  }
  [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDevice {
    [PreserveSig] int Activate(ref Guid iid, int contexto, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o);
  }
  [ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioEndpointVolume {
    [PreserveSig] int RegisterControlChangeNotify(IntPtr p);
    [PreserveSig] int UnregisterControlChangeNotify(IntPtr p);
    [PreserveSig] int GetChannelCount(out uint n);
    [PreserveSig] int SetMasterVolumeLevel(float v, IntPtr ctx);
    [PreserveSig] int SetMasterVolumeLevelScalar(float v, IntPtr ctx);
    [PreserveSig] int GetMasterVolumeLevel(out float v);
    [PreserveSig] int GetMasterVolumeLevelScalar(out float v);
    [PreserveSig] int SetChannelVolumeLevel(uint c, float v, IntPtr ctx);
    [PreserveSig] int SetChannelVolumeLevelScalar(uint c, float v, IntPtr ctx);
    [PreserveSig] int GetChannelVolumeLevel(uint c, out float v);
    [PreserveSig] int GetChannelVolumeLevelScalar(uint c, out float v);
    [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool m, IntPtr ctx);
    [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool m);
  }
  [ComImport, Guid("581333F6-28DB-41BE-BC7A-FF201F12F3F6")] class RadiosCom { }
  [ComImport, Guid("DB3AFBFB-08E6-46C6-AA70-BF9A34C30AB7"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IRadioManager {
    [PreserveSig] int IsRMSupported(out int si);
    [PreserveSig] int GetUIRadioInstances([MarshalAs(UnmanagedType.IUnknown)] out object lista);
    [PreserveSig] int GetSystemRadioState(out int encendidas, out int a, out int b);
    [PreserveSig] int SetSystemRadioState(int encendidas);
  }
  // "No molestar" de Windows: el mismo interruptor que hay en Configuracion > Notificaciones.
  [ComImport, Guid("6bff4732-81ec-4ffb-ae67-b6c1bc29631f"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IQuietHoursSettings {
    [PreserveSig] int get_UserSelectedProfile([MarshalAs(UnmanagedType.LPWStr)] out string perfil);
    [PreserveSig] int put_UserSelectedProfile([MarshalAs(UnmanagedType.LPWStr)] string perfil);
  }
  public static class NoMolestar {
    const string LIBRE = "Microsoft.QuietHoursProfile.Unrestricted", PRIORIDAD = "Microsoft.QuietHoursProfile.PriorityOnly";
    static IQuietHoursSettings Ajuste() { return (IQuietHoursSettings)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("f53321fa-34f8-4b7f-b9a3-361877cb94cf"))); }
    // 1 = activado, 0 = desactivado, -1 = no se puede saber
    public static int Leer() {
      try { string p; if (Ajuste().get_UserSelectedProfile(out p) != 0 || string.IsNullOrEmpty(p)) return -1; return p == LIBRE ? 0 : 1; }
      catch { return -1; }
    }
    public static bool Poner(bool activo) {
      try { return Ajuste().put_UserSelectedProfile(activo ? PRIORIDAD : LIBRE) == 0 && Leer() == (activo ? 1 : 0); }
      catch { return false; }
    }
  }
  public static class Centro {
    static IAudioEndpointVolume Volumen() {
      IMMDeviceEnumerator e = (IMMDeviceEnumerator)new EnumeradorCom();
      IMMDevice d;
      Marshal.ThrowExceptionForHR(e.GetDefaultAudioEndpoint(0, 1, out d));   // salida, multimedia
      Guid iid = typeof(IAudioEndpointVolume).GUID;
      object o;
      Marshal.ThrowExceptionForHR(d.Activate(ref iid, 23, IntPtr.Zero, out o));
      return (IAudioEndpointVolume)o;
    }
    public static int LeerVolumen() { float v; Marshal.ThrowExceptionForHR(Volumen().GetMasterVolumeLevelScalar(out v)); return (int)Math.Round(v * 100); }
    public static bool LeerSilencio() { bool m; Marshal.ThrowExceptionForHR(Volumen().GetMute(out m)); return m; }
    public static void PonerVolumen(int v) {
      IAudioEndpointVolume a = Volumen();
      Marshal.ThrowExceptionForHR(a.SetMasterVolumeLevelScalar(Math.Max(0, Math.Min(100, v)) / 100f, IntPtr.Zero));
      if (v > 0) a.SetMute(false, IntPtr.Zero);
    }
    public static void PonerSilencio(bool m) { Marshal.ThrowExceptionForHR(Volumen().SetMute(m, IntPtr.Zero)); }
    // Modo avion: -1 = no se puede saber.
    public static int LeerAvion() {
      try { int on, a, b; IRadioManager r = (IRadioManager)new RadiosCom(); if (r.GetSystemRadioState(out on, out a, out b) != 0) return -1; return on == 0 ? 1 : 0; }
      catch { return -1; }
    }
    public static bool PonerAvion(bool avion) {
      try { IRadioManager r = (IRadioManager)new RadiosCom(); return r.SetSystemRadioState(avion ? 0 : 1) == 0; }
      catch { return false; }
    }
  }
}
'@

$null = [Windows.Devices.Radios.Radio, Windows.System.Devices, ContentType = WindowsRuntime]
$null = [Windows.Networking.Connectivity.NetworkInformation, Windows.Networking.Connectivity, ContentType = WindowsRuntime]
$null = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager, Windows.Networking.NetworkOperators, ContentType = WindowsRuntime]
$null = [Windows.System.Power.PowerManager, Windows.System, ContentType = WindowsRuntime]
$accesoRadios = $null

function Get-Radio($tipo) {
    if (-not $script:accesoRadios) {
        $script:accesoRadios = [string](Wait-WinRT ([Windows.Devices.Radios.Radio]::RequestAccessAsync()) ([Windows.Devices.Radios.RadioAccessStatus]))
    }
    $lista = Wait-WinRT ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]])
    $lista | Where-Object { [string]$_.Kind -eq $tipo } | Select-Object -First 1
}

function Get-Zona {
    $perfil = [Windows.Networking.Connectivity.NetworkInformation]::GetInternetConnectionProfile()
    if (-not $perfil) { return $null }
    if ([string][Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager]::GetTetheringCapabilityFromConnectionProfile($perfil) -ne 'Enabled') { return $null }
    [Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager]::CreateFromConnectionProfile($perfil)
}

$brilloLeido = $null
# Estado real de la laptop. null = esta laptop no lo tiene o no se puede saber.
function Get-Centro {
    $r = [ordered]@{ wifi = $null; red = ''; bluetooth = $null; avion = $null; zona = $null; brillo = $null; volumen = $null; silencio = $null; ahorro = $null; bateria = $null; noMolestar = $null }
    try { $w = Get-Radio 'WiFi'; if ($w) { $r.wifi = [string]$w.State -eq 'On' } } catch { }
    try { $b = Get-Radio 'Bluetooth'; if ($b) { $r.bluetooth = [string]$b.State -eq 'On' } } catch { }
    try { $a = [MiFondo.Centro]::LeerAvion(); if ($a -ge 0) { $r.avion = $a -eq 1 } } catch { }
    try { $z = Get-Zona; if ($z) { $r.zona = [string]$z.TetheringOperationalState -eq 'On' } } catch { }
    try {
        $p = [Windows.Networking.Connectivity.NetworkInformation]::GetInternetConnectionProfile()
        if ($p -and $p.IsWlanConnectionProfile) { $r.red = [string]$p.WlanConnectionProfileDetails.GetConnectedSsid() }
    } catch { }
    try { $r.brillo = [int](Get-CimInstance -Namespace root/wmi -ClassName WmiMonitorBrightness -ErrorAction Stop | Select-Object -First 1).CurrentBrightness } catch { }
    try { $n = [MiFondo.NoMolestar]::Leer(); if ($n -ge 0) { $r.noMolestar = $n -eq 1 } } catch { }
    try { $r.volumen = [MiFondo.Centro]::LeerVolumen(); $r.silencio = [MiFondo.Centro]::LeerSilencio() } catch { }
    try {
        $r.ahorro = [string][Windows.System.Power.PowerManager]::EnergySaverStatus   # Disabled (enchufada), Off u On
        $r.bateria = [string][Windows.System.Power.PowerManager]::BatteryStatus -ne 'NotPresent'
    } catch { }
    $r
}

function Send-Teclas([byte[]]$teclas) {
    if (-not ('MiFondo.Teclas' -as [type])) {
        Add-Type -Namespace MiFondo -Name Teclas -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte tecla, byte codigo, uint accion, UIntPtr extra);'
    }
    foreach ($t in $teclas) { [MiFondo.Teclas]::keybd_event($t, 0, 0, [UIntPtr]::Zero) }
    [array]::Reverse($teclas)
    foreach ($t in $teclas) { [MiFondo.Teclas]::keybd_event($t, 0, 2, [UIntPtr]::Zero) }
}

# Las acciones permitidas. Devuelve el codigo de respuesta.
function Invoke-Centro($texto) {
    $d = $texto | ConvertFrom-Json
    $accion = [string]$d.accion
    switch -CaseSensitive ($accion) {
        { $_ -cin 'wifi', 'bluetooth' } {
            if ($d.valor -isnot [bool]) { return 400 }
            $radio = Get-Radio $(if ($accion -eq 'wifi') { 'WiFi' } else { 'Bluetooth' })
            if (-not $radio) { return 404 }
            $estado = if ($d.valor) { [Windows.Devices.Radios.RadioState]::On } else { [Windows.Devices.Radios.RadioState]::Off }
            $ok = [string](Wait-WinRT ($radio.SetStateAsync($estado)) ([Windows.Devices.Radios.RadioAccessStatus]))
            if ($ok -ne 'Allowed') { Start-Process $(if ($accion -eq 'wifi') { 'ms-settings:network-wifi' } else { 'ms-settings:bluetooth' }); return 202 }
            return 204
        }
        'avion' {
            if ($d.valor -isnot [bool]) { return 400 }
            # La marca de Windows sola no apaga las antenas: se apagan (y luego se encienden) aqui.
            $marca = [MiFondo.Centro]::PonerAvion($d.valor)
            $radios = @('WiFi', 'Bluetooth' | ForEach-Object { Get-Radio $_ } | Where-Object { $_ })
            if ($d.valor) {
                $script:antesDelAvion = @{}
                foreach ($r in $radios) { $script:antesDelAvion[[string]$r.Kind] = [string]$r.State -eq 'On' }
            }
            $fallo = -not $marca
            foreach ($r in $radios) {
                $encender = -not $d.valor -and ($null -eq $script:antesDelAvion -or $script:antesDelAvion[[string]$r.Kind] -ne $false)
                $estado = if ($encender) { [Windows.Devices.Radios.RadioState]::On } else { [Windows.Devices.Radios.RadioState]::Off }
                if ([string](Wait-WinRT ($r.SetStateAsync($estado)) ([Windows.Devices.Radios.RadioAccessStatus])) -ne 'Allowed') { $fallo = $true }
            }
            if (-not $d.valor) { $script:antesDelAvion = $null }
            if (-not $fallo) { return 204 }
            Start-Process 'ms-settings:network-airplanemode'; return 202   # se abre el panel de Windows
        }
        'zona' {
            if ($d.valor -isnot [bool]) { return 400 }
            $z = Get-Zona
            if (-not $z) { Start-Process 'ms-settings:network-mobilehotspot'; return 202 }
            $op = if ($d.valor) { $z.StartTetheringAsync() } else { $z.StopTetheringAsync() }
            $res = Wait-WinRT $op ([Windows.Networking.NetworkOperators.NetworkOperatorTetheringOperationResult])
            if ([string]$res.Status -ne 'Success') { Start-Process 'ms-settings:network-mobilehotspot'; return 202 }
            return 204
        }
        'brillo' {
            $v = $d.valor -as [int]
            if ($null -eq $v -or $v -lt 0 -or $v -gt 100) { return 400 }
            $m = Get-CimInstance -Namespace root/wmi -ClassName WmiMonitorBrightnessMethods -ErrorAction SilentlyContinue | Select-Object -First 1
            if (-not $m) { return 404 }
            $null = Invoke-CimMethod -InputObject $m -MethodName WmiSetBrightness -Arguments @{ Timeout = [uint32]1; Brightness = [byte]$v }
            return 204
        }
        'volumen' {
            $v = $d.valor -as [int]
            if ($null -eq $v -or $v -lt 0 -or $v -gt 100) { return 400 }
            [MiFondo.Centro]::PonerVolumen($v); return 204
        }
        'noMolestar' {
            if ($d.valor -isnot [bool]) { return 400 }
            if ([MiFondo.NoMolestar]::Poner($d.valor)) { return 204 }
            Start-Process 'ms-settings:notifications'; return 202   # se abre la pagina de Configuracion
        }
        'silencio' {
            if ($d.valor -isnot [bool]) { return 400 }
            [MiFondo.Centro]::PonerSilencio($d.valor); return 204
        }
        'abrir' {
            switch -CaseSensitive ([string]$d.valor) {
                'calculadora' { Start-Process 'calculator:' }
                'camara'      { Start-Process 'microsoft.windows.camera:' }
                'reloj'       { Start-Process 'ms-clock:' }
                'recortar'    { Start-Process 'ms-screenclip:' }
                'proyectar'   { Send-Teclas 0x5B, 0x50 }                     # Win+P
                'enfoque'     { Start-Process 'ms-settings:notifications' }   # pagina de Configuracion con No molestar
                'ahorro'      { Start-Process 'ms-settings:batterysaver' }
                'sonido'      { Start-Process 'ms-settings:sound' }
                'pantalla'    { Start-Process 'ms-settings:display' }
                default       { return 400 }
            }
            return 204
        }
        'energia' {
            $que = [string]$d.valor
            if ($que -cnotin 'suspender', 'reiniciar', 'apagar') { return 400 }
            if ([string]$d.confirmo -cne 'si') { return 428 }                # sin confirmar, nada
            if ($env:MIFONDO_PRUEBA -eq '1') {
                [IO.File]::AppendAllText((Join-Path $datos 'prueba-energia.txt'), "$que`r`n"); return 204
            }
            switch ($que) {
                'suspender' { Add-Type -AssemblyName System.Windows.Forms; $null = [Windows.Forms.Application]::SetSuspendState('Suspend', $false, $false) }
                'reiniciar' { Start-Process shutdown.exe '/r /t 0' -WindowStyle Hidden }
                'apagar'    { Start-Process shutdown.exe '/s /hybrid /t 0' -WindowStyle Hidden }
            }
            return 204
        }
        default { return 400 }
    }
}
