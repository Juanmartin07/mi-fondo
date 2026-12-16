// Piezas de los avisos que no son la ventanita de arriba:
// - Monton: las notificaciones que esperan abajo (modo reloj), como en la pantalla de bloqueo del iPad.
//   Se guardan solo en esta laptop, en datos\avisos-monton.json: como mucho 50 y ninguna de mas de 24 horas.
// - Ventanas: si hay alguna ventana tapando el fondo.
// - Silencio: con "No molestar", baja a cero el sonido de las apps de llamadas (solo de esas) y lo devuelve al quitarlo.
// - Canal: le pasa al fondo la ruedita, el touchpad y el dedo del modo reloj (centro de notificaciones).
// - Gestos: deslizar con dos dedos en el touchpad cambia de pagina en el modo widgets.
// - AbrirApp: abre solo apps del menu Inicio.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;

namespace MiFondo
{
    // ==================== El monton de abajo ====================
    class Monton
    {
        public const int MAXIMO = 50;
        static readonly TimeSpan VIDA = TimeSpan.FromHours(24);
        readonly string archivo = Path.Combine(Programa.Datos, "avisos-monton.json");
        readonly string carpetaIconos = Path.Combine(Programa.Datos, "avisos-iconos");
        readonly List<Dictionary<string, object>> lista = new List<Dictionary<string, object>>();
        readonly object cerrojo = new object();

        public Monton()
        {
            try
            {
                if (File.Exists(archivo))
                {
                    Dictionary<string, object> d = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(File.ReadAllText(archivo, Encoding.UTF8));
                    object l;
                    if (d != null && d.TryGetValue("avisos", out l) && l is System.Collections.ArrayList)
                        foreach (object o in (System.Collections.ArrayList)l) { Dictionary<string, object> x = o as Dictionary<string, object>; if (x != null && x.ContainsKey("id")) lista.Add(x); }
                }
            }
            catch { }
            Podar();
        }

        static long Ms(DateTime t) { return (long)(t.ToUniversalTime() - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds; }

        public static string NuevoId() { return Guid.NewGuid().ToString("N").Substring(0, 16); }

        // tipo: "normal" o "perdida" (llamada perdida)
        public void Agregar(Aviso a, string tipo)
        {
            string icono = GuardarIcono(a);
            Dictionary<string, object> x = new Dictionary<string, object>();
            x["id"] = a.Id; x["app"] = a.App ?? ""; x["aumid"] = a.Aumid ?? ""; x["titulo"] = a.Titulo ?? ""; x["texto"] = a.Texto ?? "";
            x["hora"] = Ms(a.Hora); x["icono"] = icono; x["tipo"] = tipo; x["clave"] = a.Clave ?? ""; x["telefono"] = a.Telefono;
            lock (cerrojo) { lista.Insert(0, x); }
            Podar();
        }

        // Quita las de mas de 24 horas y deja como mucho 50. Devuelve true si cambio algo.
        public bool Podar()
        {
            bool cambio;
            lock (cerrojo)
            {
                long limite = Ms(DateTime.Now - VIDA);
                int antes = lista.Count;
                lista.RemoveAll(x => { object h; return !x.TryGetValue("hora", out h) || Convert.ToInt64(h) < limite; });
                lista.Sort((p, q) => Convert.ToInt64(q["hora"]).CompareTo(Convert.ToInt64(p["hora"])));
                if (lista.Count > MAXIMO) lista.RemoveRange(MAXIMO, lista.Count - MAXIMO);
                cambio = lista.Count != antes;
            }
            Guardar();
            return cambio;
        }

        public void Quitar(IEnumerable<string> ids)
        {
            HashSet<string> q = new HashSet<string>(ids);
            lock (cerrojo) lista.RemoveAll(x => q.Contains(Convert.ToString(x["id"])));
            Guardar();
        }

        public void QuitarTodas() { lock (cerrojo) lista.Clear(); Guardar(); }

        public string AumidDe(string id)
        {
            lock (cerrojo) foreach (Dictionary<string, object> x in lista) if (Convert.ToString(x["id"]) == id) return Convert.ToString(x["aumid"]);
            return null;
        }

        public bool Tiene(string id) { return AumidDe(id) != null; }

        // ---------- Repetidas ----------
        // Enlace Movil copia las notificaciones del telefono: titulo = la app del telefono ("WhatsApp"),
        // primera linea = quien escribe, el resto = el mensaje. Se dejan como las demas.
        public static void Preparar(Aviso a)
        {
            a.Clave = a.Aumid ?? "";
            if (!(a.Aumid ?? "").StartsWith("Microsoft.YourPhone_", StringComparison.OrdinalIgnoreCase)) return;
            string app = Limpio(a.Titulo);
            string[] lineas = (a.Texto ?? "").Split('\n');
            if (app == "" || lineas.Length < 2 || Limpio(lineas[0]) == "") return;   // avisos propios de Enlace Movil
            a.Telefono = true;
            a.Clave = "tel:" + app.ToLowerInvariant();
            a.App = app + " · teléfono";
            a.Titulo = Limpio(lineas[0]);
            a.Texto = string.Join("\n", lineas.Skip(1).ToArray()).Trim();
        }

        static readonly Regex INVISIBLES = new Regex("[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]");
        static string Limpio(string s) { return Regex.Replace(INVISIBLES.Replace(s ?? "", ""), "\\s+", " ").Trim(); }
        static string Norma(string s) { return Regex.Replace(Limpio(s).ToLowerInvariant().Replace("~", ""), "(\\.\\.\\.|…)$", "").Trim(); }

        // El mensaje en si: la ultima linea, sin el "Nombre: " de los grupos.
        static string Cuerpo(Aviso a)
        {
            string[] l = (a.Texto ?? "").Split('\n');
            string c = l[l.Length - 1];
            int i = c.IndexOf(": ", StringComparison.Ordinal);
            if (i > 0 && i < 40) c = c.Substring(i + 2);
            return Norma(c);
        }

        static HashSet<string> Partes(Aviso a)
        {
            HashSet<string> p = new HashSet<string>();
            p.Add(Norma(a.Titulo));
            foreach (string l in (a.Texto ?? "").Split('\n')) { p.Add(Norma(l)); foreach (string t in l.Split(new[] { ": " }, StringSplitOptions.None)) p.Add(Norma(t)); }
            p.Remove("");
            return p;
        }

        public static bool Repetida(Aviso a, Aviso b)
        {
            if (Math.Abs((a.Hora - b.Hora).TotalMinutes) > 3) return false;
            string ca = Cuerpo(a), cb = Cuerpo(b);
            if (ca == "" || cb == "") return false;
            bool mismo = ca == cb || (Math.Min(ca.Length, cb.Length) >= 12 && (ca.StartsWith(cb) || cb.StartsWith(ca)));
            if (!mismo) return false;
            if (a.Aumid == b.Aumid && a.Telefono == b.Telefono) return Norma(a.Titulo) == Norma(b.Titulo);   // la misma app: repetida exacta
            string ta = Norma(a.Titulo), tb = Norma(b.Titulo);
            return ta == tb || Partes(b).Contains(ta) || Partes(a).Contains(tb);
        }

        void Guardar()
        {
            string json;
            lock (cerrojo) json = new JavaScriptSerializer().Serialize(new Dictionary<string, object> { { "version", DateTime.Now.Ticks }, { "avisos", lista } });
            try
            {
                string tmp = archivo + ".tmp";
                File.WriteAllText(tmp, json, new UTF8Encoding(false));
                if (File.Exists(archivo)) File.Replace(tmp, archivo, null); else File.Move(tmp, archivo);
            }
            catch { try { File.WriteAllText(archivo, json, new UTF8Encoding(false)); } catch { } }
        }

        // El icono de cada app se guarda una vez (datos\avisos-iconos) para que la pagina lo muestre.
        string GuardarIcono(Aviso a)
        {
            if (a.Icono == null) return "";
            try
            {
                string nombre;
                using (SHA1 sha = SHA1.Create())
                    nombre = "i" + BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes(a.Aumid ?? a.App ?? ""))).Replace("-", "").Substring(0, 16).ToLowerInvariant() + ".png";
                Directory.CreateDirectory(carpetaIconos);
                string ruta = Path.Combine(carpetaIconos, nombre);
                if (!File.Exists(ruta)) lock (a.Icono) a.Icono.Save(ruta, ImageFormat.Png);
                return nombre;
            }
            catch { return ""; }
        }
    }

    // ==================== Apps que han mandado notificaciones (para Ajustes > Notificaciones) ====================
    class AppsVistas
    {
        readonly string archivo = Path.Combine(Programa.Datos, "avisos-apps.json");
        readonly Dictionary<string, Dictionary<string, object>> apps = new Dictionary<string, Dictionary<string, object>>();
        public AppsVistas()
        {
            try
            {
                if (!File.Exists(archivo)) return;
                Dictionary<string, object> d = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(File.ReadAllText(archivo, Encoding.UTF8));
                object l;
                if (d != null && d.TryGetValue("apps", out l) && l is System.Collections.ArrayList)
                    foreach (object o in (System.Collections.ArrayList)l) { Dictionary<string, object> x = o as Dictionary<string, object>; if (x != null && x.ContainsKey("clave")) apps[Convert.ToString(x["clave"])] = x; }
            }
            catch { }
        }
        public void Apuntar(Aviso a)
        {
            if (string.IsNullOrEmpty(a.Clave)) return;
            string nombre = a.App ?? "";
            Dictionary<string, object> x;
            if (apps.TryGetValue(a.Clave, out x) && Convert.ToString(x["nombre"]) == nombre) return;
            apps[a.Clave] = new Dictionary<string, object> { { "clave", a.Clave }, { "nombre", nombre }, { "aumid", a.Aumid ?? "" } };
            while (apps.Count > 80) apps.Remove(apps.Keys.First());
            try
            {
                string json = new JavaScriptSerializer().Serialize(new Dictionary<string, object> { { "apps", apps.Values.ToList() } });
                File.WriteAllText(archivo + ".tmp", json, new UTF8Encoding(false));
                if (File.Exists(archivo)) File.Replace(archivo + ".tmp", archivo, null); else File.Move(archivo + ".tmp", archivo);
            }
            catch { }
        }
    }

    // ==================== Ventanas que tapan el fondo ====================
    static class Ventanas
    {
        delegate bool EnumProc(IntPtr h, IntPtr l);
        [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
        [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
        [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
        [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint c);
        [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
        [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowTextLength(IntPtr h);
        [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
        [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
        [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);
        [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
        [StructLayout(LayoutKind.Sequential)] public struct RECT_PUNTO { public int x, y; }

        static readonly string[] CLASES_DE_WINDOWS = { "Progman", "WorkerW", "Shell_TrayWnd", "Shell_SecondaryTrayWnd", "Windows.UI.Core.CoreWindow", "NotifyIconOverflowWindow", "TopLevelWindowForOverflowXamlIsland" };
        static readonly string[] PROGRAMAS_QUE_NO_TAPAN = { "lively", "lively.player.webview2", "muelle", "mi fondo", "textinputhost", "shellexperiencehost", "searchhost", "startmenuexperiencehost", "lockapp" };

        public static string Clase(IntPtr h) { StringBuilder s = new StringBuilder(128); GetClassName(h, s, 128); return s.ToString(); }

        public static string Programa(IntPtr h)
        {
            uint pid; GetWindowThreadProcessId(h, out pid);
            try { using (Process p = Process.GetProcessById((int)pid)) return p.ProcessName.ToLowerInvariant(); } catch { return ""; }
        }

        public static bool EsEscritorio(IntPtr h) { string c = Clase(h); return c == "Progman" || c == "WorkerW"; }

        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr padre, IntPtr despues, string clase, string titulo);
        // Si se ven los iconos del escritorio (Mi fondo los oculta, pero la persona puede volver a ponerlos)
        public static bool IconosVisibles()
        {
            bool si = false;
            EnumWindows(delegate (IntPtr h, IntPtr l)
            {
                if (!EsEscritorio(h)) return true;
                IntPtr vista = FindWindowEx(h, IntPtr.Zero, "SHELLDLL_DefView", null);
                IntPtr lista = vista == IntPtr.Zero ? IntPtr.Zero : FindWindowEx(vista, IntPtr.Zero, "SysListView32", null);
                if (lista != IntPtr.Zero && IsWindowVisible(lista)) { si = true; return false; }
                return true;
            }, IntPtr.Zero);
            return si;
        }

        // true si hay alguna ventana de una app abierta (no minimizada) en la pantalla principal.
        public static bool HayVentanaTapando()
        {
            System.Drawing.Rectangle pantalla = System.Windows.Forms.Screen.PrimaryScreen.Bounds;
            long minimo = (long)pantalla.Width * pantalla.Height / 50;    // al menos el 2 % de la pantalla
            bool hay = false;
            EnumWindows(delegate (IntPtr h, IntPtr l)
            {
                if (!IsWindowVisible(h) || IsIconic(h) || GetWindow(h, 4) != IntPtr.Zero) return true;
                int ex = GetWindowLong(h, -20);
                if ((ex & 0x80) != 0 && (ex & 0x40000) == 0) return true;          // ventanas de herramientas
                int oculta; if (DwmGetWindowAttribute(h, 14, out oculta, 4) == 0 && oculta != 0) return true;
                if (GetWindowTextLength(h) == 0) return true;
                if (CLASES_DE_WINDOWS.Contains(Clase(h))) return true;
                RECT r; if (!GetWindowRect(h, out r)) return true;
                int x0 = Math.Max(r.L, pantalla.Left), y0 = Math.Max(r.T, pantalla.Top), x1 = Math.Min(r.R, pantalla.Right), y1 = Math.Min(r.B, pantalla.Bottom);
                if (x1 <= x0 || y1 <= y0 || (long)(x1 - x0) * (y1 - y0) < minimo) return true;
                if (PROGRAMAS_QUE_NO_TAPAN.Contains(Programa(h))) return true;
                hay = true;
                return false;
            }, IntPtr.Zero);
            return hay;
        }
    }

    // ==================== Abrir la app de un aviso ====================
    static class Abridor
    {
        [ComImport, Guid("43826d1e-e718-42ee-bc55-a1e261c37bfe"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IShellItem { }
        [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
        static extern void SHCreateItemFromParsingName(string ruta, IntPtr pbc, [MarshalAs(UnmanagedType.LPStruct)] Guid riid, [MarshalAs(UnmanagedType.Interface)] out IShellItem item);
        [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);

        // Solo apps que estan en el menu Inicio (carpeta "Aplicaciones" de Windows). Si no, el centro de notificaciones.
        public static void AbrirApp(string aumid)
        {
            try
            {
                if (!string.IsNullOrEmpty(aumid) && aumid.Length < 300 && Regex.IsMatch(aumid, @"^[A-Za-z0-9._\-!{}\\ ~]+$") && !aumid.Contains(".."))
                {
                    IShellItem item = null;
                    try { SHCreateItemFromParsingName("shell:AppsFolder\\" + aumid, IntPtr.Zero, typeof(IShellItem).GUID, out item); } catch { item = null; }
                    if (item != null) { Marshal.ReleaseComObject(item); Process.Start("explorer.exe", "shell:AppsFolder\\" + aumid); return; }
                }
                keybd_event(0x5B, 0, 0, UIntPtr.Zero); keybd_event(0x4E, 0, 0, UIntPtr.Zero);       // Win+N
                keybd_event(0x4E, 0, 2, UIntPtr.Zero); keybd_event(0x5B, 0, 2, UIntPtr.Zero);
            }
            catch { }
        }
    }

    // ==================== Silencio de las apps de llamadas ====================
    // Solo el volumen de cada una de esas apps en el mezclador de Windows: Spotify y lo demas siguen igual.
    static class Silencio
    {
        public static readonly string[] APPS = { "whatsapp", "whatsapp.root", "ms-teams", "teams", "msteams", "phoneexperiencehost", "yourphone", "discord", "skype", "zoom", "telegram", "signal", "messenger", "facebook messenger", "viber", "line" };
        static readonly string apuntes = Path.Combine(Programa.Datos, "silenciadas.txt");
        static readonly HashSet<string> silenciadas = new HashSet<string>();   // ids de sesion que silencio Mi fondo

        [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumerator { }
        [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IMMDeviceEnumerator { [PreserveSig] int EnumAudioEndpoints(int flujo, int estado, out IMMDeviceCollection c); }
        [ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IMMDeviceCollection { [PreserveSig] int GetCount(out int n); [PreserveSig] int Item(int i, out IMMDevice d); }
        [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IMMDevice { [PreserveSig] int Activate([MarshalAs(UnmanagedType.LPStruct)] Guid iid, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
        [ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IAudioSessionManager2
        {
            [PreserveSig] int GetAudioSessionControl(IntPtr a, int b, out IntPtr c);
            [PreserveSig] int GetSimpleAudioVolume(IntPtr a, int b, out IntPtr c);
            [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator e);
        }
        [ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IAudioSessionEnumerator { [PreserveSig] int GetCount(out int n); [PreserveSig] int GetSession(int i, out IAudioSessionControl2 s); }
        [ComImport, Guid("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IAudioSessionControl2
        {
            [PreserveSig] int GetState(out int s);
            [PreserveSig] int GetDisplayName(out IntPtr n);
            [PreserveSig] int SetDisplayName(string n, IntPtr g);
            [PreserveSig] int GetIconPath(out IntPtr p);
            [PreserveSig] int SetIconPath(string p, IntPtr g);
            [PreserveSig] int GetGroupingParam(out Guid g);
            [PreserveSig] int SetGroupingParam(IntPtr g, IntPtr c);
            [PreserveSig] int RegisterAudioSessionNotification(IntPtr n);
            [PreserveSig] int UnregisterAudioSessionNotification(IntPtr n);
            [PreserveSig] int GetSessionIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string id);
            [PreserveSig] int GetSessionInstanceIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string id);
            [PreserveSig] int GetProcessId(out uint pid);
        }
        [ComImport, Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface ISimpleAudioVolume
        {
            [PreserveSig] int SetMasterVolume(float v, IntPtr g);
            [PreserveSig] int GetMasterVolume(out float v);
            [PreserveSig] int SetMute(bool m, IntPtr g);
            [PreserveSig] int GetMute(out bool m);
        }

        static string NombreDe(uint pid)
        {
            try { using (Process p = Process.GetProcessById((int)pid)) return p.ProcessName.ToLowerInvariant(); } catch { return ""; }
        }

        // Recorre todas las salidas de sonido y llama a "hacer" con cada sesion de una app de llamadas.
        static void Recorrer(Action<string, string, ISimpleAudioVolume> hacer)
        {
            IMMDeviceEnumerator en = (IMMDeviceEnumerator)new MMDeviceEnumerator();
            IMMDeviceCollection col;
            if (en.EnumAudioEndpoints(0 /* salida */, 1 /* activas */, out col) != 0) return;
            int n; col.GetCount(out n);
            for (int i = 0; i < n; i++)
            {
                IMMDevice d; if (col.Item(i, out d) != 0) continue;
                object o; if (d.Activate(typeof(IAudioSessionManager2).GUID, 1, IntPtr.Zero, out o) != 0) continue;
                IAudioSessionEnumerator se; if (((IAudioSessionManager2)o).GetSessionEnumerator(out se) != 0) continue;
                int m; se.GetCount(out m);
                for (int j = 0; j < m; j++)
                {
                    IAudioSessionControl2 s; if (se.GetSession(j, out s) != 0 || s == null) continue;
                    uint pid; s.GetProcessId(out pid);
                    string nombre = NombreDe(pid);
                    if (!APPS.Contains(nombre)) continue;
                    string id; s.GetSessionInstanceIdentifier(out id);
                    hacer(nombre, id ?? "", (ISimpleAudioVolume)s);
                }
            }
        }

        // Con "No molestar": silencia esas apps. La que esta al frente (por ejemplo, si contestas) suena normal.
        public static void Aplicar()
        {
            string alFrente = Ventanas.Programa(Ventanas.GetForegroundWindow());
            bool nuevas = false;
            try
            {
                Recorrer(delegate (string nombre, string id, ISimpleAudioVolume v)
                {
                    bool mudo; v.GetMute(out mudo);
                    if (nombre == alFrente || (nombre == "whatsapp" && alFrente == "whatsapp.root") || (nombre == "whatsapp.root" && alFrente == "whatsapp"))
                    {
                        if (silenciadas.Contains(id) && mudo) { v.SetMute(false, IntPtr.Zero); silenciadas.Remove(id); }
                        return;
                    }
                    if (!mudo) { v.SetMute(true, IntPtr.Zero); silenciadas.Add(id); nuevas = true; }
                });
            }
            catch { }
            if (nuevas) try { File.WriteAllText(apuntes, string.Join("\r\n", silenciadas.ToArray())); } catch { }
        }

        // Al quitar "No molestar" (o al arrancar, si se quedo algo): devuelve el sonido solo de las que silencio Mi fondo.
        public static void Devolver()
        {
            HashSet<string> ids = new HashSet<string>(silenciadas);
            try { if (File.Exists(apuntes)) foreach (string l in File.ReadAllLines(apuntes)) if (l.Trim() != "") ids.Add(l.Trim()); } catch { }
            if (ids.Count == 0) return;
            try { Recorrer(delegate (string nombre, string id, ISimpleAudioVolume v) { if (ids.Contains(id)) v.SetMute(false, IntPtr.Zero); }); } catch { }
            silenciadas.Clear();
            try { File.Delete(apuntes); } catch { }
        }

        public static bool EsDeLlamadas(string aumid, string app)
        {
            string t = ((aumid ?? "") + " " + (app ?? "")).ToLowerInvariant();
            return Regex.IsMatch(t, "whatsapp|teams|yourphone|enlace m|phone link|discord|skype|zoom|telegram|signal|messenger|viber|facetime|\\bline\\b");
        }
    }

    // ==================== Canal con el fondo ====================
    // La pagina se queda escuchando aqui (http://localhost:47617/ruedita, "server-sent events") y el icono
    // le pasa al momento la ruedita, el touchpad y el dedo del modo reloj. Si no se usan, no hay nada que
    // mirar cada rato: no gasta. Solo dentro de esta laptop, solo para el fondo (https://*.localhost) y solo
    // sale movimiento: "r 120" (avanzar 120 milesimas del alto) y "d/m/u x y" (dedo: toca, se mueve, suelta).
    class Canal
    {
        public const int PUERTO = 47617;
        TcpListener oido;
        readonly List<TcpClient> clientes = new List<TcpClient>();
        readonly Queue<string> cola = new Queue<string>();
        readonly AutoResetEvent hay = new AutoResetEvent(false);
        int rueda;
        volatile int conectados;
        public bool Conectado { get { return conectados > 0; } }

        public Canal()
        {
            Hilo(Escuchar); Hilo(Enviar);
        }
        static void Hilo(ThreadStart f) { Thread h = new Thread(f); h.IsBackground = true; h.Start(); }

        public void Rueda(int cuanto) { Interlocked.Add(ref rueda, cuanto); hay.Set(); }
        public void Dedo(char que, int x, int y)
        {
            lock (cola) { if (cola.Count < 500) cola.Enqueue(que + " " + x + " " + y); }
            hay.Set();
        }

        void Escuchar()
        {
            while (true)
            {
                try
                {
                    oido = new TcpListener(IPAddress.Loopback, PUERTO);
                    oido.Start();
                    while (true) { TcpClient c = oido.AcceptTcpClient(); Hilo(delegate { Atender(c); }); }
                }
                catch { try { oido.Stop(); } catch { } Thread.Sleep(30000); }     // puerto ocupado: se prueba mas tarde
            }
        }

        void Atender(TcpClient c)
        {
            try
            {
                c.NoDelay = true; c.ReceiveTimeout = 5000; c.SendTimeout = 1000;
                NetworkStream s = c.GetStream();
                StringBuilder pedido = new StringBuilder();
                byte[] b = new byte[2048];
                while (pedido.Length < 16384 && pedido.ToString().IndexOf("\r\n\r\n", StringComparison.Ordinal) < 0)
                {
                    int n = s.Read(b, 0, b.Length);
                    if (n <= 0) { c.Close(); return; }
                    pedido.Append(Encoding.ASCII.GetString(b, 0, n));
                }
                string t = pedido.ToString();
                Match origen = Regex.Match(t, "\r\nOrigin: (https://[a-z0-9-]+\\.localhost)\r\n", RegexOptions.IgnoreCase);
                bool casa = Regex.IsMatch(t, "\r\nHost: (localhost|127\\.0\\.0\\.1):" + PUERTO + "\r\n", RegexOptions.IgnoreCase);
                if (!origen.Success || !casa || !t.StartsWith("GET /ruedita ", StringComparison.Ordinal))
                {
                    byte[] no = Encoding.ASCII.GetBytes("HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
                    s.Write(no, 0, no.Length); c.Close(); return;
                }
                byte[] si = Encoding.ASCII.GetBytes("HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nCache-Control: no-store\r\nConnection: keep-alive\r\nAccess-Control-Allow-Origin: "
                    + origen.Groups[1].Value + "\r\n\r\nretry: 5000\n\n");
                lock (clientes)
                {
                    while (clientes.Count >= 4) { clientes[0].Close(); clientes.RemoveAt(0); }
                    s.Write(si, 0, si.Length);
                    clientes.Add(c); conectados = clientes.Count;
                }
                c.ReceiveTimeout = 0;
                while (s.Read(b, 0, b.Length) > 0) { }      // se queda aqui hasta que el fondo se cierre
            }
            catch { }
            Quitar(c);
        }

        void Quitar(TcpClient c)
        {
            lock (clientes) { clientes.Remove(c); conectados = clientes.Count; }
            try { c.Close(); } catch { }
        }

        void Enviar()
        {
            while (true)
            {
                hay.WaitOne();
                StringBuilder s = new StringBuilder();
                int r = Interlocked.Exchange(ref rueda, 0);
                if (r != 0) s.Append("data: r ").Append(r).Append("\n\n");
                lock (cola) while (cola.Count > 0) s.Append("data: ").Append(cola.Dequeue()).Append("\n\n");
                if (s.Length == 0) continue;
                byte[] b = Encoding.ASCII.GetBytes(s.ToString());
                TcpClient[] todos; lock (clientes) todos = clientes.ToArray();
                foreach (TcpClient c in todos) try { c.GetStream().Write(b, 0, b.Length); } catch { Quitar(c); }
                Thread.Sleep(5);      // junta lo que llegue seguido
            }
        }
    }

    // ==================== Gestos del touchpad y de la pantalla tactil ====================
    // Ademas, un toque corto con el dedo en el fondo: Lively no lo pasa, asi que se repite como un clic
    // normal del mouse en el mismo sitio (la pagina ignora el segundo si alguna vez llegan los dos).
    // Lively no pasa la rueda ni el touchpad al fondo, y el dedo le llega desordenado. Si el escritorio
    // esta al frente y el gesto empieza encima del fondo, deslizar con dos dedos en el touchpad, la rueda
    // o el dedo a un lado en la pantalla se convierte en las flechas <- -> del teclado, que si le llegan
    // al fondo y cambian de pagina. Solo en el modo widgets.
    class Gestos
    {
        delegate IntPtr ProcRaton(int codigo, IntPtr w, IntPtr l);
        [DllImport("user32.dll")] static extern IntPtr SetWindowsHookEx(int tipo, ProcRaton f, IntPtr mod, uint hilo);
        [DllImport("user32.dll")] static extern bool UnhookWindowsHookEx(IntPtr h);
        [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr h, int c, IntPtr w, IntPtr l);
        [DllImport("kernel32.dll")] static extern IntPtr GetModuleHandle(string m);
        [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Ventanas.RECT_PUNTO p);
        [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint f);
        [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
        [StructLayout(LayoutKind.Sequential)] struct DatoRaton { public int x, y; public int datos, flags, tiempo; public IntPtr extra; }

        IntPtr gancho = IntPtr.Zero;
        readonly ProcRaton proc;
        int acumulado;
        DateTime ultimo = DateTime.MinValue, bloqueadoHasta = DateTime.MinValue;
        // dedo en la pantalla: donde y cuando empezo (solo si empezo encima del fondo)
        bool dedo;
        int dedoX, dedoY;
        DateTime dedoT;

        public Gestos()
        {
            proc = Recibir;
            // Donde esta el fondo (lo dice la pagina cuando cambia): Windows avisa al cambiar el archivo
            try
            {
                File.Delete(Path.Combine(Programa.Datos, "monton-rueda.json"));      // lo usaba la 2.0.8
                vigiaZona = new FileSystemWatcher(Programa.Datos, "monton-zona.json");
                vigiaZona.Changed += delegate { LeerZona(); };
                vigiaZona.Created += delegate { LeerZona(); };
                vigiaZona.EnableRaisingEvents = true;
            }
            catch { }
            LeerZona();
        }

        // ---------- Centro de notificaciones (modo reloj): ruedita, touchpad y dedo en cualquier parte del fondo ----------
        readonly Canal canal = new Canal();
        FileSystemWatcher vigiaZona;
        readonly string archivoZona = Path.Combine(Programa.Datos, "monton-zona.json");
        volatile int[] zona;      // x, y, ancho, alto del fondo en pixeles; null = ahora no se usa (otro modo, editando...)
        bool dedoEnFondo;
        DateTime ultimaRueda = DateTime.MinValue;
        bool esTouchpad, natural = true;

        void LeerZona()
        {
            for (int i = 0; i < 4; i++)
            {
                try
                {
                    if (!File.Exists(archivoZona)) { zona = null; return; }
                    Dictionary<string, object> d = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(File.ReadAllText(archivoZona));
                    int[] z = { Convert.ToInt32(d["x"]), Convert.ToInt32(d["y"]), Convert.ToInt32(d["w"]), Convert.ToInt32(d["h"]) };
                    zona = z[2] > 0 && z[3] > 0 ? z : null;
                    return;
                }
                catch { Thread.Sleep(60); }     // se estaba escribiendo
            }
        }

        bool EnElFondo(int x, int y)
        {
            int[] z = zona;
            if (Widgets || z == null || !canal.Conectado) return false;      // sin el fondo escuchando, la ruedita sigue su camino
            return x >= z[0] && x < z[0] + z[2] && y >= z[1] && y < z[1] + z[3] && SobreElFondo(x, y);
        }

        // Ruedita del mouse: hacia arriba = avanzar. Touchpad: dos dedos hacia arriba = avanzar, como en el
        // iPhone, segun el sentido que la persona tenga puesto en Windows. Se distinguen porque el touchpad
        // manda trocitos y la ruedita pasos enteros de 120.
        void Ruedita(int delta)
        {
            DateTime ahora = DateTime.Now;
            if ((ahora - ultimaRueda).TotalMilliseconds > 500)
            {
                esTouchpad = false;
                try { natural = Convert.ToInt32(Microsoft.Win32.Registry.GetValue("HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\PrecisionTouchPad", "ScrollDirection", 0) ?? 0) == 0; } catch { natural = true; }
            }
            ultimaRueda = ahora;
            if (delta % 120 != 0) esTouchpad = true;
            canal.Rueda(esTouchpad && natural ? -delta : delta);
        }
        [DllImport("user32.dll")] static extern short GetAsyncKeyState(int vk);

        public bool Activo { get { return gancho != IntPtr.Zero; } }
        public bool Widgets;   // touchpad y deslizar el dedo solo pasan paginas en el modo widgets

        [StructLayout(LayoutKind.Sequential)] struct MI { public int dx, dy; public int data; public uint flags, time; public IntPtr extra; }
        [StructLayout(LayoutKind.Explicit)] struct IN { [FieldOffset(0)] public uint type; [FieldOffset(8)] public MI m; }
        [DllImport("user32.dll")] static extern uint SendInput(uint n, IN[] i, int size);
        [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
        static void ClicEn(int x, int y)
        {
            IN[] a = new IN[3];
            int w = GetSystemMetrics(0), h = GetSystemMetrics(1);
            for (int i = 0; i < 3; i++) { a[i].type = 0; a[i].m.dx = (int)((long)x * 65535 / Math.Max(1, w - 1)); a[i].m.dy = (int)((long)y * 65535 / Math.Max(1, h - 1)); }
            a[0].m.flags = 0x8001; a[1].m.flags = 0x8002; a[2].m.flags = 0x8004;     // mover, apretar, soltar
            SendInput(3, a, Marshal.SizeOf(typeof(IN)));
        }

        public void Poner(bool si)
        {
            if (si && gancho == IntPtr.Zero) gancho = SetWindowsHookEx(14, proc, GetModuleHandle(null), 0);
            else if (!si && gancho != IntPtr.Zero) { UnhookWindowsHookEx(gancho); gancho = IntPtr.Zero; }
        }

        IntPtr Recibir(int codigo, IntPtr w, IntPtr l)
        {
            try
            {
                int m = w.ToInt32();
                if (codigo >= 0 && m == 0x0200)
                {
                    // el dedo se mueve: el fondo lo sigue en vivo
                    if (dedo && dedoEnFondo)
                    {
                        DatoRaton d = (DatoRaton)Marshal.PtrToStructure(l, typeof(DatoRaton));
                        if (((long)d.extra & 0xFFFFFF80L) == 0xFF515780L) canal.Dedo('m', d.x, d.y);
                    }
                }
                else if (codigo >= 0 && (m == 0x0201 || m == 0x0202))
                {
                    DatoRaton d = (DatoRaton)Marshal.PtrToStructure(l, typeof(DatoRaton));
                    // Windows marca asi el "mouse" que sale de tocar la pantalla
                    bool tactil = ((long)d.extra & 0xFFFFFF80L) == 0xFF515780L;
                    if (tactil && m == 0x0201) { dedo = SobreElFondo(d.x, d.y); dedoEnFondo = dedo && EnElFondo(d.x, d.y); if (dedoEnFondo) canal.Dedo('d', d.x, d.y); dedoX = d.x; dedoY = d.y; dedoT = DateTime.Now; }
                    else if (tactil && m == 0x0202 && dedo)
                    {
                        dedo = false;
                        if (dedoEnFondo) canal.Dedo('u', d.x, d.y);
                        int dx = d.x - dedoX, dy = d.y - dedoY;
                        int ancho = System.Windows.Forms.Screen.PrimaryScreen.Bounds.Width;
                        double ms = (DateTime.Now - dedoT).TotalMilliseconds;
                        // (con los iconos del escritorio a la vista no: el clic de mas podria abrir uno)
                        if (Math.Abs(dx) < 15 && Math.Abs(dy) < 15 && ms < 700 && Ventanas.EsEscritorio(Ventanas.GetForegroundWindow()) && !Ventanas.IconosVisibles())
                        {
                            int x = d.x, y = d.y;
                            // despues de que Windows termine con el toque
                            ThreadPool.QueueUserWorkItem(delegate { Thread.Sleep(40); ClicEn(x, y); });
                        }
                        else if (Widgets && Math.Abs(dx) > ancho * 0.07 && Math.Abs(dx) > Math.Abs(dy) * 1.5 && (DateTime.Now - dedoT).TotalMilliseconds < 1500
                            && Ventanas.EsEscritorio(Ventanas.GetForegroundWindow()))
                        {
                            byte tecla = (byte)(dx < 0 ? 0x27 : 0x25);   // dedo a la izquierda = pagina siguiente, como en el iPad
                            keybd_event(tecla, 0, 1, UIntPtr.Zero); keybd_event(tecla, 0, 3, UIntPtr.Zero);
                        }
                    }
                }
                else if (codigo >= 0 && (m == 0x020E || m == 0x020A) && !Widgets)
                {
                    // Modo reloj: en cualquier parte del fondo, la ruedita (y el touchpad) abre y recorre el centro
                    // de notificaciones. Se la queda Mi fondo: no hace nada mas. (Con Ctrl, no: cambia los iconos.)
                    // (aunque la ventana activa sea otra: la ruedita va a lo que hay debajo del cursor)
                    DatoRaton d = (DatoRaton)Marshal.PtrToStructure(l, typeof(DatoRaton));
                    if (m == 0x020A && EnElFondo(d.x, d.y) && GetAsyncKeyState(0x11) >= 0)
                    {
                        Ruedita((short)((d.datos >> 16) & 0xFFFF));
                        return (IntPtr)1;
                    }
                }
                else if (codigo >= 0 && Widgets && (m == 0x020E || m == 0x020A))
                {
                    DatoRaton d = (DatoRaton)Marshal.PtrToStructure(l, typeof(DatoRaton));
                    short delta = (short)((d.datos >> 16) & 0xFFFF);
                    DateTime ahora = DateTime.Now;
                    // un gesto termina cuando deja de llegar movimiento un momento
                    if ((ahora - ultimo).TotalMilliseconds > 280) { acumulado = 0; bloqueadoHasta = DateTime.MinValue; }
                    ultimo = ahora;
                    if (ahora < bloqueadoHasta) { bloqueadoHasta = ahora.AddMilliseconds(280); return CallNextHookEx(gancho, codigo, w, l); }
                    if (Ventanas.EsEscritorio(Ventanas.GetForegroundWindow()) && SobreElFondo(d.x, d.y))
                    {
                        // horizontal: a la derecha = pagina siguiente; rueda normal: hacia abajo = siguiente
                        acumulado += m == 0x020E ? delta : -delta;
                        if (Math.Abs(acumulado) >= 120)
                        {
                            byte tecla = (byte)(acumulado > 0 ? 0x27 : 0x25);
                            keybd_event(tecla, 0, 1, UIntPtr.Zero); keybd_event(tecla, 0, 3, UIntPtr.Zero);
                            acumulado = 0;
                            bloqueadoHasta = ahora.AddMilliseconds(280);   // un gesto = una pagina
                        }
                    }
                }
            }
            catch { }
            return CallNextHookEx(gancho, codigo, w, l);
        }

        static bool SobreElFondo(int x, int y)
        {
            IntPtr h = WindowFromPoint(new Ventanas.RECT_PUNTO { x = x, y = y });
            if (h == IntPtr.Zero) return false;
            return Ventanas.EsEscritorio(GetAncestor(h, 2));
        }
    }
}
