// Avisos arriba, como en el iPhone (opcion de Ajustes > Avisos; viene apagada).
// - Lee las notificaciones que ya llegan a Windows (WhatsApp, correo...) con el permiso que da
//   Windows a las apps del equipo. Todo pasa en esta laptop: nada se manda a internet.
// - Modo reloj sin ventanas tapando el fondo: se quedan abajo, en el monton (Monton.cs; solo en
//   datos\avisos-monton.json, como mucho 50 y 24 horas). Modo widgets, o con alguna ventana abierta:
//   salen arriba en el centro, en una ventanita de vidrio que no quita el foco, y se van solas o al
//   deslizarlas hacia arriba (y tambien quedan en el monton hasta que se ven).
// - Sin banner con "No molestar", en pantalla completa ni en juegos: solo al monton. Con "No molestar"
//   las llamadas se apuntan como "Llamada perdida" y el sonido de las apps de llamadas se silencia.
// - Para que no salgan dobles, apaga el aviso de abajo a la derecha de cada app (el historial de
//   Windows sigue igual) y lo vuelve a dejar como estaba al apagar la opcion, al salir o al desinstalar.
//   Lo que cambia se apunta en datos\avisos-windows.txt.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;
using Windows.Storage.Streams;
using Windows.UI.Notifications;
using Windows.UI.Notifications.Management;

namespace MiFondo
{
    class Aviso
    {
        public string Aumid, App, Titulo, Texto, Id = Monton.NuevoId();
        public string Clave = "";         // la app, para Ajustes > Notificaciones (las del telefono: "tel:whatsapp")
        public bool Telefono;             // llego por Enlace Movil (copia de una notificacion del telefono)
        public DateTime Hora = DateTime.Now;
        public bool PuedeBanner = true;   // la persona no quito el aviso de esa app en Windows
        public Bitmap Icono;
    }

    class Avisos
    {
        const string CLAVE = @"Software\Microsoft\Windows\CurrentVersion\Notifications\Settings";
        // Estas siguen con el aviso de Windows: alarmas y llamadas tienen botones que hacen falta.
        static readonly string[] PROPIAS_DE_WINDOWS = { "Windows.SystemToast.", "Microsoft.WindowsAlarms_", "Microsoft.YourPhone_", "MSTeams_", "Microsoft.Teams", "MicrosoftTeams" };

        readonly Control hilo;
        readonly string apuntes = Path.Combine(Programa.Datos, "avisos-windows.txt");
        bool activo;
        int segundos = 5;
        double vidrioT, vidrioD;          // Ajustes > Vidrio para los avisos: -1 ... 1
        bool abajo = true;                // Ajustes > Avisos: en modo reloj, al monton de abajo
        bool silenciar = true;            // Ajustes > Avisos: con "No molestar", silenciar las apps de llamadas
        string modo = "reloj";
        readonly Monton monton = new Monton();
        readonly Gestos gestos = new Gestos();
        readonly System.Windows.Forms.Timer vigiaNoMolestar = new System.Windows.Forms.Timer();
        bool noMolestar;
        readonly List<Aviso> perdidas = new List<Aviso>();
        readonly List<Aviso> recientes = new List<Aviso>();   // las de los ultimos minutos, para no repetir
        HashSet<string> apagadas = new HashSet<string>();     // Ajustes > Notificaciones: apps que no muestran nada
        readonly AppsVistas appsVistas = new AppsVistas();   // llamadas mientras estaba "No molestar"
        FileSystemWatcher vigiaOrdenes;
        readonly string carpetaOrdenes = Path.Combine(Programa.Datos, "avisos-ordenes");
        UserNotificationListener lector;
        HashSet<uint> vistas = new HashSet<uint>();
        FileSystemWatcher vigiaAjustes, vigiaPrueba;
        Thread vigiaWindows;
        ManualResetEvent pararVigia;
        System.Windows.Forms.Timer repaso = new System.Windows.Forms.Timer();
        System.Windows.Forms.Timer releerAjustes = new System.Windows.Forms.Timer();
        int leyendo, otraVez;
        readonly Queue<Aviso> cola = new Queue<Aviso>();
        Banner actual;

        public Avisos(Control hilo)
        {
            this.hilo = hilo;
            repaso.Interval = 60000;      // por si se pierde algun aviso del registro de Windows
            repaso.Tick += delegate { Leer(); ApagarAvisosWindows(); monton.Podar(); };
            releerAjustes.Interval = 600;
            releerAjustes.Tick += delegate { releerAjustes.Stop(); Aplicar(); };
            try
            {
                vigiaAjustes = new FileSystemWatcher(Programa.Datos, "guardado.json");
                vigiaAjustes.NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.Size | NotifyFilters.FileName;
                FileSystemEventHandler h = delegate { hilo.BeginInvoke((MethodInvoker)delegate { releerAjustes.Stop(); releerAjustes.Start(); }); };
                vigiaAjustes.Changed += h; vigiaAjustes.Created += h;
                vigiaAjustes.Renamed += delegate { hilo.BeginInvoke((MethodInvoker)delegate { releerAjustes.Stop(); releerAjustes.Start(); }); };
                vigiaAjustes.EnableRaisingEvents = true;
                vigiaPrueba = new FileSystemWatcher(Programa.Datos, "avisos-prueba.json");
                vigiaPrueba.NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.Size | NotifyFilters.FileName;
                FileSystemEventHandler hp = delegate { hilo.BeginInvoke((MethodInvoker)delegate { Probar(); }); };
                vigiaPrueba.Changed += hp; vigiaPrueba.Created += hp;
                vigiaPrueba.EnableRaisingEvents = true;
                // Lo que se pide desde el monton de la pagina (borrar, abrir): lo pasa el ayudante en archivos
                Directory.CreateDirectory(carpetaOrdenes);
                vigiaOrdenes = new FileSystemWatcher(carpetaOrdenes, "*.json");
                vigiaOrdenes.NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.FileName;
                FileSystemEventHandler ho = delegate { hilo.BeginInvoke((MethodInvoker)delegate { Ordenes(); }); };
                vigiaOrdenes.Created += ho; vigiaOrdenes.Changed += ho;
                // el ayudante la escribe con otro nombre y luego la renombra: sin esto, la orden se quedaba esperando
                vigiaOrdenes.Renamed += delegate { hilo.BeginInvoke((MethodInvoker)delegate { Ordenes(); }); };
                vigiaOrdenes.EnableRaisingEvents = true;
            }
            catch { }
            noMolestar = NoMolestarActivo();
            if (!noMolestar) Silencio.Devolver();          // por si se quedo algo silenciado
            vigiaNoMolestar.Interval = 2000;
            vigiaNoMolestar.Tick += delegate { RevisarNoMolestar(); };
            vigiaNoMolestar.Start();
            Aplicar();
            Ordenes();
        }

        // ---------- "No molestar" ----------
        void RevisarNoMolestar()
        {
            bool ahora = NoMolestarActivo();
            if (ahora && activo && silenciar) Silencio.Aplicar();
            if (ahora == noMolestar) return;
            noMolestar = ahora;
            if (!ahora) { Silencio.Devolver(); MostrarPerdidas(); }
        }

        // Al quitar "No molestar": quien llamo y a que hora (ya estan en el monton; arriba si no se ve).
        void MostrarPerdidas()
        {
            if (perdidas.Count == 0) return;
            List<Aviso> l = new List<Aviso>(perdidas);
            perdidas.Clear();
            if (!activo || (abajo && modo != "widgets" && !Ventanas.HayVentanaTapando())) return;
            Aviso a = new Aviso();
            a.Aumid = l[0].Aumid; a.App = l[0].App; a.Icono = l[0].Icono; a.Id = "";
            a.Titulo = l.Count == 1 ? "Llamada perdida" : l.Count + " llamadas perdidas";
            a.Texto = string.Join(" · ", l.Select(x => x.Titulo + " (" + x.Hora.ToString("H:mm") + ")").ToArray());
            // Windows tarda un poco en dejar mostrar avisos después de quitar "No molestar": se espera
            int intentos = 0;
            System.Windows.Forms.Timer espera = new System.Windows.Forms.Timer();
            espera.Interval = 1500;
            espera.Tick += delegate
            {
                if (!SePuedeMostrar() && ++intentos < 8) return;
                espera.Stop();
                espera.Dispose();
                if (!SePuedeMostrar()) return;           // sigue sin poderse (pantalla completa, juego...): queda en el monton
                lock (cola) cola.Enqueue(a);
                if (actual == null) Siguiente();
            };
            espera.Start();
        }

        // ---------- Ordenes del monton ----------
        void Ordenes()
        {
            string[] archivos;
            try { archivos = Directory.GetFiles(carpetaOrdenes, "*.json"); } catch { return; }
            foreach (string f in archivos.OrderBy(x => x))
            {
                Dictionary<string, object> d = null;
                try { d = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(File.ReadAllText(f, Encoding.UTF8)); }
                catch (IOException) { continue; }       // aun se esta escribiendo: llegara otro aviso
                catch { }
                // Una orden vieja (de antes de arrancar, por ejemplo durante una actualizacion) ya no vale:
                // asi nunca se borra nada que la persona no acabe de pedir.
                bool vieja = false;
                try { vieja = (DateTime.UtcNow - File.GetCreationTimeUtc(f)).TotalSeconds > 120; } catch { }
                try { File.Delete(f); } catch { }
                if (d == null) continue;
                object acc, ids, id;
                d.TryGetValue("accion", out acc);
                string accion = Convert.ToString(acc);
                Registro("orden del monton: " + accion + (vieja ? " (vieja: no se hace)" : ""));
                if (vieja) continue;
                if (accion == "todas") monton.QuitarTodas();
                else if (accion == "borrar" && d.TryGetValue("ids", out ids) && ids is System.Collections.ArrayList)
                    monton.Quitar(((System.Collections.ArrayList)ids).Cast<object>().Select(x => Convert.ToString(x)));
                else if (accion == "abrir" && d.TryGetValue("id", out id))
                {
                    string aumid = monton.AumidDe(Convert.ToString(id));
                    if (aumid == null) continue;
                    Abridor.AbrirApp(aumid);
                    monton.Quitar(new[] { Convert.ToString(id) });
                }
            }
        }

        // ---------- Encender y apagar segun Ajustes ----------
        static Dictionary<string, object> Hijo(Dictionary<string, object> d, string k)
        {
            object v;
            return d != null && d.TryGetValue(k, out v) ? v as Dictionary<string, object> : null;
        }
        static double Numero(Dictionary<string, object> d, string k)
        {
            object v;
            if (d == null || !d.TryGetValue(k, out v) || v == null || v is bool || v is string) return 0;
            try { return Math.Max(-1, Math.Min(1, Convert.ToDouble(v, System.Globalization.CultureInfo.InvariantCulture))); } catch { return 0; }
        }

        void LeerAjustes(out bool si, out int seg)
        {
            si = false; seg = 5;
            try
            {
                string ruta = Path.Combine(Programa.Datos, "guardado.json");
                if (!File.Exists(ruta)) { vidrioT = vidrioD = 0; return; }
                Dictionary<string, object> g = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(File.ReadAllText(ruta, Encoding.UTF8));
                Dictionary<string, object> aj = Hijo(g, "ajustes");
                // Ajustes > Vidrio (lo general) mas Ajustes > Notificaciones (su vidrio). 0 = como viene.
                Dictionary<string, object> vi = Hijo(aj, "vidrio");
                Dictionary<string, object> pa = Hijo(vi, "avisos");   // las notificaciones tienen siempre su propio vidrio (Ajustes > Notificaciones)
                vidrioT = Math.Max(-1, Math.Min(1, Numero(vi, "transparencia") + Numero(pa, "transparencia")));
                vidrioD = Math.Max(-1, Math.Min(1, Numero(vi, "desenfoque") + Numero(pa, "desenfoque")));
                object md;
                modo = g != null && g.TryGetValue("modo", out md) && Convert.ToString(md) == "widgets" ? "widgets" : "reloj";
                Dictionary<string, object> av = Hijo(aj, "avisos");
                abajo = true; silenciar = true;
                HashSet<string> ap = new HashSet<string>();
                object lap;
                if (av != null && av.TryGetValue("apagadas", out lap) && lap is System.Collections.ArrayList)
                    foreach (object o in (System.Collections.ArrayList)lap) if (o is string) ap.Add((string)o);
                apagadas = ap;
                if (av == null) return;
                object x;
                if (av.TryGetValue("activo", out x) && x is bool) si = (bool)x;
                if (av.TryGetValue("abajo", out x) && x is bool) abajo = (bool)x;
                if (av.TryGetValue("silenciarLlamadas", out x) && x is bool) silenciar = (bool)x;
                if (av.TryGetValue("segundos", out x) && x != null) { try { seg = Math.Max(2, Math.Min(15, Convert.ToInt32(x))); } catch { } }
            }
            catch { si = activo; seg = segundos; }   // a medio escribir: se queda como estaba
        }

        // ---------- Aviso de ejemplo (Ajustes > Vidrio) ----------
        Banner prueba;
        void Probar()
        {
            double t = 0, d = 0;
            try
            {
                string ruta = Path.Combine(Programa.Datos, "avisos-prueba.json");
                Dictionary<string, object> p = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(File.ReadAllText(ruta, Encoding.UTF8));
                t = Numero(p, "transparencia"); d = Numero(p, "desenfoque");
            }
            catch { return; }
            if (prueba != null && !prueba.IsDisposed) { prueba.Rehacer(t, d); return; }
            Aviso a = new Aviso();
            a.Aumid = ""; a.App = "Mi fondo"; a.Titulo = "Aviso de ejemplo"; a.Texto = "Así se verá el vidrio de tus avisos de arriba.";
            a.Icono = IconoPropio(Path.Combine(Programa.Sistema, "icono.ico"));
            prueba = new Banner(a, 6, t, d);
            prueba.SinClic = true;
            prueba.Hecho += delegate { prueba = null; };
            prueba.Mostrar();
        }

        // El icono de Mi fondo trae sus imagenes en PNG: se toma la de 128 (o la mas grande) tal cual.
        static Bitmap IconoPropio(string ruta)
        {
            try
            {
                byte[] b = File.ReadAllBytes(ruta);
                int n = BitConverter.ToUInt16(b, 4), mejor = -1, mejorAncho = 0;
                for (int i = 0; i < n; i++)
                {
                    int o = 6 + 16 * i, w = b[o] == 0 ? 256 : b[o];
                    if (mejor < 0 || (w <= 128 && w > mejorAncho) || (mejorAncho > 128 && w < mejorAncho)) { mejor = o; mejorAncho = w; }
                }
                if (mejor < 0) return null;
                int largo = BitConverter.ToInt32(b, mejor + 8), desde = BitConverter.ToInt32(b, mejor + 12);
                using (MemoryStream m = new MemoryStream(b, desde, largo)) using (Image img = Image.FromStream(m)) return new Bitmap(img);
            }
            catch { return null; }
        }

        void Aplicar()
        {
            bool si; int seg;
            LeerAjustes(out si, out seg);
            segundos = seg;
            try { gestos.Widgets = modo == "widgets"; gestos.Poner(true); } catch { }   // toques en la pantalla y paginas con el touchpad
            if (si == activo) return;
            if (si) Encender(); else Apagar();
        }

        void Encender()
        {
            try
            {
                lector = UserNotificationListener.Current;
                if (lector.GetAccessStatus() != UserNotificationListenerAccessStatus.Allowed)
                {
                    UserNotificationListenerAccessStatus s = Esperar(lector.RequestAccessAsync());
                    if (s != UserNotificationListenerAccessStatus.Allowed) { Registro("Windows no da permiso para leer las notificaciones"); return; }
                }
                foreach (UserNotification u in Esperar(lector.GetNotificationsAsync(NotificationKinds.Toast))) vistas.Add(u.Id);
            }
            catch (Exception e) { Registro("no se pueden leer las notificaciones: " + e.Message); return; }
            activo = true;
            ApagarAvisosWindows();
            // Windows anota en el registro la hora de la ultima notificacion de cada app: al cambiar, se mira.
            pararVigia = new ManualResetEvent(false);
            ManualResetEvent parar = pararVigia;
            vigiaWindows = new Thread(delegate () { Vigilar(parar); });
            vigiaWindows.IsBackground = true;
            vigiaWindows.Start();
            repaso.Start();
            Registro("avisos arriba: encendidos");
        }

        public void Apagar()
        {
            activo = false;
            repaso.Stop();
            if (pararVigia != null) { pararVigia.Set(); pararVigia = null; vigiaWindows = null; }
            lock (cola) cola.Clear();
            if (actual != null) actual.Irse();
            DevolverAvisosWindows(apuntes);
            Silencio.Devolver();
            Registro("avisos arriba: apagados");
        }

        // ---------- El aviso de abajo a la derecha de cada app ----------
        static bool EsDeWindows(string aumid)
        {
            foreach (string p in PROPIAS_DE_WINDOWS) if (aumid.StartsWith(p, StringComparison.OrdinalIgnoreCase)) return true;
            return false;
        }

        Dictionary<string, string> LeerApuntes()
        {
            Dictionary<string, string> d = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            try { foreach (string l in File.ReadAllLines(apuntes)) { string[] p = l.Split('\t'); if (p.Length == 2 && p[0] != "") d[p[0]] = p[1]; } } catch { }
            return d;
        }

        // La persona apago las notificaciones de esa app en Windows: tampoco salen aqui.
        static bool Apagada(string aumid)
        {
            try
            {
                using (RegistryKey k = Registry.CurrentUser.OpenSubKey(CLAVE + "\\" + aumid))
                {
                    object en = k == null ? null : k.GetValue("Enabled");
                    return en is int && (int)en == 0;
                }
            }
            catch { return false; }
        }

        // La persona ya habia quitado el aviso de esa app en Windows: tampoco sale arriba (si al monton).
        bool QuitadoPorLaPersona(string aumid)
        {
            try
            {
                using (RegistryKey k = Registry.CurrentUser.OpenSubKey(CLAVE + "\\" + aumid))
                {
                    if (k == null) return false;
                    object b = k.GetValue("ShowBanner");
                    return b is int && (int)b == 0 && !LeerApuntes().ContainsKey(aumid);
                }
            }
            catch { return false; }
        }

        void ApagarAvisoWindows(string aumid, Dictionary<string, string> hechos, StringBuilder nuevos)
        {
            if (string.IsNullOrEmpty(aumid) || aumid.IndexOf('\t') >= 0 || EsDeWindows(aumid) || hechos.ContainsKey(aumid)) return;
            try
            {
                using (RegistryKey k = Registry.CurrentUser.CreateSubKey(CLAVE + "\\" + aumid))
                {
                    object b = k.GetValue("ShowBanner");
                    if (b is int && (int)b == 0) return;          // ya lo habia quitado la persona: se respeta
                    nuevos.Append(aumid).Append('\t').Append(b is int ? b.ToString() : "").Append("\r\n");
                    hechos[aumid] = "";
                    k.SetValue("ShowBanner", 0, RegistryValueKind.DWord);
                }
            }
            catch { }
        }

        void ApagarAvisosWindows()
        {
            if (!activo) return;
            Dictionary<string, string> hechos = LeerApuntes();
            StringBuilder nuevos = new StringBuilder();
            try
            {
                using (RegistryKey k = Registry.CurrentUser.OpenSubKey(CLAVE))
                    if (k != null)
                        foreach (string app in k.GetSubKeyNames())
                            using (RegistryKey a = k.OpenSubKey(app))
                            {
                                object en = a == null ? null : a.GetValue("Enabled");
                                if (en is int && (int)en == 0) continue;     // notificaciones apagadas: nada que hacer
                                ApagarAvisoWindows(app, hechos, nuevos);
                            }
            }
            catch { }
            Apuntar(nuevos);
        }

        void Apuntar(StringBuilder nuevos)
        {
            if (nuevos.Length == 0) return;
            try { File.AppendAllText(apuntes, nuevos.ToString(), new UTF8Encoding(false)); } catch { }
        }

        // Tambien lo usa la bandeja al salir. Deja cada app como estaba antes.
        public static void DevolverAvisosWindows(string archivo)
        {
            if (!File.Exists(archivo)) return;
            try
            {
                foreach (string l in File.ReadAllLines(archivo))
                {
                    string[] p = l.Split('\t');
                    if (p.Length != 2 || p[0] == "") continue;
                    try
                    {
                        using (RegistryKey k = Registry.CurrentUser.OpenSubKey(CLAVE + "\\" + p[0], true))
                        {
                            if (k == null) continue;
                            object b = k.GetValue("ShowBanner");
                            if (!(b is int) || (int)b != 0) continue;        // la persona lo cambio despues: se respeta
                            int antes;
                            if (int.TryParse(p[1], out antes)) k.SetValue("ShowBanner", antes, RegistryValueKind.DWord);
                            else k.DeleteValue("ShowBanner", false);
                        }
                    }
                    catch { }
                }
                File.Delete(archivo);
            }
            catch { }
        }

        [DllImport("advapi32.dll")]
        static extern int RegNotifyChangeKeyValue(Microsoft.Win32.SafeHandles.SafeRegistryHandle clave, bool subclaves, int filtro, Microsoft.Win32.SafeHandles.SafeWaitHandle evento, bool asincrono);

        void Vigilar(ManualResetEvent parar)
        {
            try
            {
                using (RegistryKey k = Registry.CurrentUser.OpenSubKey(CLAVE))
                using (AutoResetEvent cambio = new AutoResetEvent(false))
                {
                    if (k == null) return;
                    while (true)
                    {
                        if (RegNotifyChangeKeyValue(k.Handle, true, 4 /* valores */, cambio.SafeWaitHandle, true) != 0) return;
                        if (WaitHandle.WaitAny(new WaitHandle[] { parar, cambio }) == 0) return;
                        Thread.Sleep(120);      // Windows escribe varias cosas seguidas
                        Leer();
                    }
                }
            }
            catch (Exception e) { Registro("vigia: " + e.Message); hilo.BeginInvoke((MethodInvoker)delegate { repaso.Interval = 3000; }); }   // sin vigia, se mira cada 3 s
        }

        // ---------- Leer las notificaciones nuevas ----------
        void Leer()
        {
            if (!activo) return;
            if (Interlocked.Exchange(ref leyendo, 1) == 1) { otraVez = 1; return; }
            ThreadPool.QueueUserWorkItem(delegate {
                try
                {
                    do { otraVez = 0; LeerAhora(); } while (otraVez == 1 && activo);
                }
                catch (Exception e) { Registro("no se pudieron leer las notificaciones: " + e.GetType().Name + " " + e.Message); }
                finally { leyendo = 0; }
            });
        }

        void LeerAhora()
        {
            if (lector == null) return;
            UserNotificationListener l = UserNotificationListener.Current;   // en este hilo: no se puede usar el de otro
            IReadOnlyList<UserNotification> lista = Esperar(l.GetNotificationsAsync(NotificationKinds.Toast));
            HashSet<uint> ahora = new HashSet<uint>();
            List<UserNotification> nuevas = new List<UserNotification>();
            foreach (UserNotification u in lista) { ahora.Add(u.Id); if (!vistas.Contains(u.Id)) nuevas.Add(u); }
            if (Environment.GetEnvironmentVariable("MIFONDO_DEPURAR") == "1") Registro("lectura: " + lista.Count + " en Windows, " + nuevas.Count + " nuevas");
            vistas = ahora;
            Dictionary<string, string> hechos = null;
            StringBuilder apuntar = new StringBuilder();
            foreach (UserNotification u in nuevas.OrderBy(x => x.CreationTime))
            {
                if ((DateTimeOffset.Now - u.CreationTime).TotalSeconds > 60) continue;   // viejas (al volver de suspender)
                string aumid = "";
                try { aumid = u.AppInfo.AppUserModelId ?? ""; } catch { }
                if (aumid.StartsWith("Windows.SystemToast.", StringComparison.OrdinalIgnoreCase) || aumid.StartsWith("Microsoft.WindowsAlarms_", StringComparison.OrdinalIgnoreCase) || Apagada(aumid)) continue;
                bool puedeBanner = !EsDeWindows(aumid) && !QuitadoPorLaPersona(aumid);
                if (hechos == null) hechos = LeerApuntes();
                if (puedeBanner) ApagarAvisoWindows(aumid, hechos, apuntar);      // una app nueva: desde ya, sin aviso doble
                Aviso a = Armar(u, aumid);
                if (a == null) continue;
                a.PuedeBanner = puedeBanner;
                try { a.Hora = u.CreationTime.LocalDateTime; } catch { }
                hilo.BeginInvoke((MethodInvoker)delegate { Poner(a); });
            }
            Apuntar(apuntar);
        }

        static Aviso Armar(UserNotification u, string aumid)
        {
            try
            {
                NotificationBinding b = u.Notification.Visual.GetBinding(KnownNotificationBindings.ToastGeneric);
                if (b == null) return null;
                List<string> textos = b.GetTextElements().Select(t => (t.Text ?? "").Trim()).Where(t => t != "").ToList();
                if (textos.Count == 0) return null;
                Aviso a = new Aviso();
                a.Aumid = aumid;
                try { a.App = u.AppInfo.DisplayInfo.DisplayName; } catch { a.App = ""; }
                a.Titulo = textos[0];
                a.Texto = string.Join("\n", textos.Skip(1).ToArray());
                if (a.Texto == "" && a.Titulo != a.App) { a.Texto = a.Titulo; a.Titulo = ""; }
                a.Icono = Icono(u, aumid);
                Monton.Preparar(a);
                return a;
            }
            catch { return null; }
        }

        // ---------- Mostrar ----------
        static readonly Regex LLAMADA = new Regex(@"llamada|videollamada|llamando|te est. llamando|incoming|calling|\bcall\b|missed", RegexOptions.IgnoreCase);

        void Poner(Aviso a)
        {
            if (!activo) return;
            if (string.IsNullOrEmpty(a.Clave)) Monton.Preparar(a);
            appsVistas.Apuntar(a);
            if (apagadas.Contains(a.Clave)) return;                  // la persona la apago en Ajustes
            // La misma notificacion por dos caminos (WhatsApp y Enlace Movil, Chrome y la app del telefono...): una sola vez.
            recientes.RemoveAll(x => Math.Abs((a.Hora - x.Hora).TotalMinutes) > 3);
            Aviso igual = recientes.FirstOrDefault(x => Monton.Repetida(a, x));
            if (igual != null)
            {
                if (a.Telefono || !igual.Telefono) return;           // ya llego por la app de la laptop
                monton.Quitar(new[] { igual.Id });                   // primero llego la del telefono: se queda la de la laptop
                recientes.Remove(igual);
            }
            recientes.Add(a);
            bool dnd = NoMolestarActivo();
            bool llamada = dnd && Silencio.EsDeLlamadas(a.Aumid, a.App) && LLAMADA.IsMatch((a.Titulo ?? "") + " " + (a.Texto ?? ""));
            if (llamada)
            {
                // Con "No molestar" no se avisa: queda como llamada perdida (una por persona, aunque Windows mande varias)
                string quien = a.Titulo != "" ? a.Titulo : a.Texto.Split('\n')[0];
                if (perdidas.Any(x => x.Aumid == a.Aumid && x.Titulo == quien && (a.Hora - x.Hora).TotalMinutes < 3)) return;
                a.Titulo = quien; a.Texto = "Llamada perdida";
                perdidas.Add(a);
                if (abajo) monton.Agregar(a, "perdida");
                return;
            }
            if (abajo) monton.Agregar(a, "normal");
            // Arriba solo si no se ve el monton: modo widgets, alguna ventana tapando el fondo o el monton apagado
            if (!a.PuedeBanner || (abajo && modo != "widgets" && !Ventanas.HayVentanaTapando())) return;
            lock (cola) { cola.Enqueue(a); while (cola.Count > 4) cola.Dequeue(); }
            if (actual == null) Siguiente();
            else actual.Apurar();
        }

        void Siguiente()
        {
            Aviso a;
            lock (cola) { if (cola.Count == 0) { actual = null; return; } a = cola.Dequeue(); }
            if (!activo || !SePuedeMostrar()) { Siguiente(); return; }   // se queda en el historial de Windows
            int quedan; lock (cola) quedan = cola.Count;
            actual = new Banner(a, quedan > 0 ? 3 : segundos, vidrioT, vidrioD);
            actual.Hecho += delegate { actual = null; Siguiente(); };
            actual.Abierto += delegate (Aviso x) { if (!string.IsNullOrEmpty(x.Id)) monton.Quitar(new[] { x.Id }); };   // ya se vio
            actual.Apurar_si(delegate { lock (cola) return cola.Count > 0; });
            actual.Mostrar();
        }

        [DllImport("shell32.dll")] static extern int SHQueryUserNotificationState(out int estado);

        // No en pantalla completa, juegos, presentaciones, con la sesion bloqueada ni con "No molestar".
        static bool SePuedeMostrar()
        {
            try
            {
                int e;
                if (SHQueryUserNotificationState(out e) == 0 && e != 5 && e != 6) return false;   // 5 = libre, 6 = recien instalado
            }
            catch { }
            return !NoMolestarActivo();
        }

        [ComImport, Guid("6bff4732-81ec-4ffb-ae67-b6c1bc29631f"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IQuietHoursSettings
        {
            [PreserveSig] int get_UserSelectedProfile([MarshalAs(UnmanagedType.LPWStr)] out string perfil);
        }

        static bool NoMolestarActivo()
        {
            try
            {
                IQuietHoursSettings q = (IQuietHoursSettings)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("f53321fa-34f8-4b7f-b9a3-361877cb94cf")));
                string p;
                return q.get_UserSelectedProfile(out p) == 0 && !string.IsNullOrEmpty(p) && p != "Microsoft.QuietHoursProfile.Unrestricted";
            }
            catch { return false; }
        }

        // ---------- Iconos ----------
        static Bitmap Icono(UserNotification u, string aumid)
        {
            try
            {
                IRandomAccessStreamWithContentType s = Esperar(u.AppInfo.DisplayInfo.GetLogo(new Windows.Foundation.Size(96, 96)).OpenReadAsync());
                using (DataReader r = new DataReader(s))
                {
                    uint n = Esperar(r.LoadAsync((uint)s.Size));
                    byte[] b = new byte[n];
                    r.ReadBytes(b);
                    using (MemoryStream m = new MemoryStream(b)) using (Bitmap x = new Bitmap(m)) return new Bitmap(x);
                }
            }
            catch (Exception e) { Depurar("icono 1: " + e.GetType().Name); }
            try { Bitmap b = IconoShell(aumid, 96); if (b != null) return b; Depurar("icono 2: nulo"); } catch (Exception e) { Depurar("icono 2: " + e.GetType().Name + " " + e.Message); }
            return null;
        }

        [ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IShellItemImageFactory { [PreserveSig] int GetImage(TAMANO tamano, int opciones, out IntPtr hbmp); }
        [StructLayout(LayoutKind.Sequential)] struct TAMANO { public int cx, cy; }
        [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
        static extern void SHCreateItemFromParsingName(string ruta, IntPtr pbc, [MarshalAs(UnmanagedType.LPStruct)] Guid riid, [MarshalAs(UnmanagedType.Interface)] out IShellItemImageFactory item);
        [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr h);

        static Bitmap IconoShell(string aumid, int px)
        {
            IShellItemImageFactory f;
            SHCreateItemFromParsingName("shell:AppsFolder\\" + aumid, IntPtr.Zero, typeof(IShellItemImageFactory).GUID, out f);
            IntPtr h;
            if (f.GetImage(new TAMANO { cx = px, cy = px }, 0, out h) != 0) return null;
            try
            {
                // Image.FromHbitmap pierde la transparencia: se copian los pixeles tal cual.
                using (Bitmap sin = Image.FromHbitmap(h))
                {
                    Rectangle r = new Rectangle(0, 0, sin.Width, sin.Height);
                    BitmapData d = sin.LockBits(r, ImageLockMode.ReadOnly, PixelFormat.Format32bppRgb);
                    try
                    {
                        Bitmap con = new Bitmap(sin.Width, sin.Height, PixelFormat.Format32bppArgb);
                        BitmapData d2 = con.LockBits(r, ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
                        // fila por fila: la imagen puede venir de abajo hacia arriba (Stride negativo)
                        int fila = sin.Width * 4;
                        byte[] buf = new byte[fila * sin.Height];
                        for (int y = 0; y < sin.Height; y++)
                            Marshal.Copy(new IntPtr(d.Scan0.ToInt64() + (long)y * d.Stride), buf, y * fila, fila);
                        bool hayAlfa = false;
                        for (int i = 3; i < buf.Length; i += 4) if (buf[i] != 0) { hayAlfa = true; break; }
                        if (!hayAlfa) for (int i = 3; i < buf.Length; i += 4) buf[i] = 255;
                        for (int y = 0; y < sin.Height; y++)
                            Marshal.Copy(buf, y * fila, new IntPtr(d2.Scan0.ToInt64() + (long)y * d2.Stride), fila);
                        con.UnlockBits(d2);
                        return con;
                    }
                    finally { sin.UnlockBits(d); }
                }
            }
            finally { DeleteObject(h); }
        }

        // ---------- Ayudas ----------
        static T Esperar<T>(Windows.Foundation.IAsyncOperation<T> op)
        {
            DateTime limite = DateTime.Now.AddSeconds(10);
            while (op.Status == Windows.Foundation.AsyncStatus.Started)
            {
                if (DateTime.Now > limite) { op.Cancel(); throw new TimeoutException(); }
                Thread.Sleep(4);
            }
            return op.GetResults();
        }

        static void Depurar(string t) { if (Environment.GetEnvironmentVariable("MIFONDO_DEPURAR") == "1") Registro(t); }

        static void Registro(string t)
        {
            try { File.AppendAllText(Path.Combine(Programa.Datos, "avisos.log"), DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss ") + t + "\r\n"); } catch { }
        }
    }

    // ---------- La ventanita de vidrio ----------
    class Banner : Form
    {
        public event EventHandler Hecho;
        readonly Aviso aviso;
        readonly float s;                       // escala de la pantalla (125 % = 1.25)
        Bitmap imagen;
        int ancho, alto, margen, xFinal, yFinal;
        System.Windows.Forms.Timer reloj = new System.Windows.Forms.Timer();
        Stopwatch tiempo = new Stopwatch();
        enum Fase { Entrando, Quieto, Saliendo, Volviendo }
        Fase fase = Fase.Entrando;
        double desde, desplazado, restante;
        int arrastreY = int.MinValue;
        bool arrastrando, movido;
        Func<bool> hayMas;

        const int WS_EX_LAYERED = 0x80000, WS_EX_TOOLWINDOW = 0x80, WS_EX_NOACTIVATE = 0x08000000, WS_EX_TOPMOST = 0x8;

        Rectangle pantalla;
        int yActual = int.MinValue;
        public bool SinClic;              // el de ejemplo no abre nada
        double vidrioT, vidrioD;
        Bitmap detras;                    // lo que hay detras, sin desenfocar (se toma una vez)
        Rectangle zonaDetras;

        public Banner(Aviso a, int segundos, double transparencia, double desenfoque)
        {
            vidrioT = transparencia; vidrioD = desenfoque;
            aviso = a;
            restante = segundos * 1000;
            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false;
            StartPosition = FormStartPosition.Manual;
            TopMost = true;
            pantalla = Screen.PrimaryScreen.Bounds;
            s = Math.Max(1f, GetDpiForSystem() / 96f);
            Armar(pantalla);
            Bounds = new Rectangle(xFinal, -alto, ancho, alto);
            reloj.Interval = 15;
            reloj.Tick += delegate { Paso(); };
        }

        public void Apurar_si(Func<bool> f) { hayMas = f; }
        public void Apurar() { if (fase == Fase.Quieto && restante > 2500) restante = 2500; }

        protected override bool ShowWithoutActivation { get { return true; } }
        protected override CreateParams CreateParams
        {
            get { CreateParams c = base.CreateParams; c.ExStyle |= WS_EX_LAYERED | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE | WS_EX_TOPMOST; return c; }
        }
        const int WM_MOUSEACTIVATE = 0x21, MA_NOACTIVATE = 3;
        protected override void WndProc(ref Message m)
        {
            if (m.Msg == WM_MOUSEACTIVATE) { m.Result = (IntPtr)MA_NOACTIVATE; return; }
            base.WndProc(ref m);
        }

        public void Mostrar()
        {
            CreateHandle();
            Pintar(-alto, 0);
            ShowWindow(Handle, 4);       // SW_SHOWNOACTIVATE
            SetWindowPos(Handle, (IntPtr)(-1), 0, 0, 0, 0, 0x13);   // siempre encima, sin mover ni activar
            tiempo.Start();
            reloj.Start();
        }

        // Ajustes > Vidrio: se vuelve a dibujar con otro vidrio (el de ejemplo, mientras se mueve la barra)
        public void Rehacer(double transparencia, double desenfoque)
        {
            vidrioT = transparencia; vidrioD = desenfoque;
            Armar(pantalla);
            if (fase == Fase.Saliendo || fase == Fase.Volviendo) { fase = Fase.Quieto; desplazado = 0; }
            if (fase == Fase.Quieto) { restante = 6000; Pintar(yFinal + (int)desplazado, 255); }
        }

        public void Irse() { if (fase != Fase.Saliendo) { fase = Fase.Saliendo; desde = desplazado; tiempo.Restart(); } }

        static double Suave(double t) { t = Math.Max(0, Math.Min(1, t)); return 1 - Math.Pow(1 - t, 3); }

        void Paso()
        {
            double ms = tiempo.Elapsed.TotalMilliseconds;
            Point raton = Cursor.Position;
            bool encima = new Rectangle(xFinal + margen, yActual + margen, ancho - 2 * margen, alto - 2 * margen).Contains(raton);
            switch (fase)
            {
                case Fase.Entrando:
                    {
                        double t = Suave(ms / 380);
                        desplazado = -(yFinal + alto) * (1 - t);
                        Pintar((int)(yFinal + desplazado), (byte)(255 * Math.Min(1, ms / 200)));
                        if (ms >= 380) { fase = Fase.Quieto; desplazado = 0; tiempo.Restart(); Pintar(yFinal, 255); }
                        break;
                    }
                case Fase.Quieto:
                    if (arrastrando) break;
                    if (!encima) restante -= reloj.Interval;
                    if (restante <= 0) Irse();
                    break;
                case Fase.Volviendo:
                    {
                        double t = Suave(ms / 200);
                        Pintar((int)(yFinal + desde * (1 - t)), 255);
                        if (ms >= 200) { fase = Fase.Quieto; desplazado = 0; }
                        break;
                    }
                case Fase.Saliendo:
                    {
                        double t = Math.Min(1, ms / 260);
                        double y = yFinal + desde - (yFinal + alto + desde) * t * t;
                        Pintar((int)y, (byte)(255 * (1 - t)));
                        if (ms >= 260) Terminar();
                        break;
                    }
            }
        }

        void Terminar()
        {
            reloj.Stop();
            ShowWindow(Handle, 0);
            EventHandler h = Hecho;
            Hecho = null;
            BeginInvoke((MethodInvoker)delegate { Dispose(); if (h != null) h(this, EventArgs.Empty); });
        }

        protected override void OnMouseDown(MouseEventArgs e)
        {
            if (e.Button != MouseButtons.Left || fase == Fase.Saliendo) return;
            arrastrando = true; movido = false;
            arrastreY = Cursor.Position.Y;
            Capture = true;
        }

        protected override void OnMouseMove(MouseEventArgs e)
        {
            if (!arrastrando) return;
            int d = Cursor.Position.Y - arrastreY;
            if (Math.Abs(d) > 4 * s) movido = true;
            if (!movido) return;
            if (fase == Fase.Entrando || fase == Fase.Volviendo) fase = Fase.Quieto;
            desplazado = d > 0 ? d * 0.25 : d;      // hacia abajo apenas se mueve, como en el iPhone
            Pintar((int)(yFinal + desplazado), 255);
        }

        protected override void OnMouseUp(MouseEventArgs e)
        {
            if (!arrastrando) return;
            arrastrando = false;
            Capture = false;
            if (!movido) { if (!SinClic) Abrir(); Irse(); return; }
            if (desplazado < -18 * s) Irse();
            else { fase = Fase.Volviendo; desde = desplazado; tiempo.Restart(); }
        }

        // Clic: abre la app (solo apps del menu Inicio) o, si no se sabe cual es, el centro de notificaciones.
        public event Action<Aviso> Abierto;
        void Abrir()
        {
            Abridor.AbrirApp(aviso.Aumid);
            if (Abierto != null) Abierto(aviso);
        }

        // ---------- Dibujo ----------
        int E(float v) { return (int)Math.Round(v * s); }

        void Armar(Rectangle pantalla)
        {
            margen = E(26);
            int an = E(400), pad = E(14), ic = E(38), x0 = pad + ic + E(12), anchoTexto = an - x0 - pad;
            Font fApp = new Font("Segoe UI", 12.5f * s, FontStyle.Regular, GraphicsUnit.Pixel);
            Font fTit = new Font("Segoe UI Semibold", 14.5f * s, FontStyle.Regular, GraphicsUnit.Pixel);
            Font fTex = new Font("Segoe UI", 14f * s, FontStyle.Regular, GraphicsUnit.Pixel);
            StringFormat sf = new StringFormat(StringFormatFlags.LineLimit);
            sf.Trimming = StringTrimming.EllipsisWord;
            StringFormat una = new StringFormat(StringFormatFlags.NoWrap);
            una.Trimming = StringTrimming.EllipsisCharacter;
            int hApp = E(17), hTit = aviso.Titulo == "" ? 0 : E(20), lineaTex = E(19);
            int hTex = 0;
            if (aviso.Texto != "")
                using (Bitmap b = new Bitmap(1, 1)) using (Graphics g = Graphics.FromImage(b))
                {
                    g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
                    SizeF m = g.MeasureString(aviso.Texto, fTex, anchoTexto, sf);
                    hTex = Math.Min(lineaTex * 2 + E(2), (int)Math.Ceiling(m.Height));
                }
            int altoTarjeta = Math.Max(ic + 2 * pad, pad + hApp + E(1) + hTit + hTex + pad);
            ancho = an + 2 * margen;
            alto = altoTarjeta + 2 * margen;
            xFinal = pantalla.Left + (pantalla.Width - ancho) / 2;
            yFinal = pantalla.Top + E(10) - margen;

            if (imagen != null) imagen.Dispose();
            imagen = new Bitmap(ancho, alto, PixelFormat.Format32bppArgb);
            Rectangle tarjeta = new Rectangle(margen, margen, an, altoTarjeta);
            // Ajustes > Vidrio: -1 ... 1, 0 = como viene
            double borroso = vidrioD < 0 ? 1 + vidrioD : 1 + 2 * vidrioD;
            int tinte = (int)Math.Round(150 * (1 + Math.Min(vidrioT, 0)) + 105 * Math.Max(vidrioT, 0) * 0.85);
            int sombraLetras = (int)Math.Round(255 * (0.22 + 0.5 * Math.Max(0, -vidrioT)));
            using (Graphics g = Graphics.FromImage(imagen))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                float radio = E(22);
                // sombra suave
                using (Bitmap sombra = new Bitmap(Math.Max(1, ancho / 4), Math.Max(1, alto / 4), PixelFormat.Format32bppArgb))
                {
                    using (Graphics gs = Graphics.FromImage(sombra))
                    using (GraphicsPath p = Redondo(new RectangleF(tarjeta.X / 4f, (tarjeta.Y + E(5)) / 4f, tarjeta.Width / 4f, tarjeta.Height / 4f), radio / 4))
                    using (SolidBrush b = new SolidBrush(Color.FromArgb(110, 0, 0, 0)))
                    { gs.SmoothingMode = SmoothingMode.AntiAlias; gs.FillPath(b, p); }
                    g.DrawImage(sombra, new Rectangle(-E(4), -E(2), ancho + E(8), alto + E(8)));
                }
                using (GraphicsPath p = Redondo(tarjeta, radio))
                {
                    // vidrio: lo que hay detras, muy desenfocado y oscurecido
                    if (detras == null)
                    {
                        zonaDetras = new Rectangle(xFinal + tarjeta.X, yFinal + tarjeta.Y, tarjeta.Width, tarjeta.Height);
                        detras = Capturar(zonaDetras);
                    }
                    using (Bitmap fondo = Desenfocar(detras, zonaDetras.Size, borroso))
                    {
                        g.SetClip(p);
                        if (fondo != null) g.DrawImage(fondo, tarjeta);
                        using (SolidBrush b = new SolidBrush(Color.FromArgb(fondo != null ? Math.Max(0, Math.Min(255, tinte)) : 235, 28, 28, 30))) g.FillRectangle(b, tarjeta);
                        g.ResetClip();
                    }
                    using (Pen borde = new Pen(Color.FromArgb(38, 255, 255, 255), Math.Max(1, s))) g.DrawPath(borde, p);
                }
                // icono
                Rectangle ri = new Rectangle(tarjeta.X + pad, tarjeta.Y + (altoTarjeta - ic) / 2, ic, ic);
                if (aviso.Icono != null)
                    using (GraphicsPath p = Redondo(ri, E(9))) { g.SetClip(p); g.DrawImage(aviso.Icono, ri); g.ResetClip(); }
                else
                    using (GraphicsPath p = Redondo(ri, E(9))) using (SolidBrush b = new SolidBrush(Color.FromArgb(70, 255, 255, 255))) g.FillPath(b, p);
                // textos
                g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
                int x = tarjeta.X + x0, y = tarjeta.Y + pad - E(2);
                using (SolidBrush gris = new SolidBrush(Color.FromArgb(160, 255, 255, 255)))
                using (SolidBrush blanco = new SolidBrush(Color.FromArgb(250, 255, 255, 255)))
                using (SolidBrush texto = new SolidBrush(Color.FromArgb(225, 255, 255, 255)))
                using (SolidBrush sombra = new SolidBrush(Color.FromArgb(Math.Max(0, Math.Min(255, sombraLetras / 3)), 0, 0, 0)))
                {
                    SizeF ahora = g.MeasureString("ahora", fApp);
                    Letras(g, "ahora", fApp, gris, sombra, new RectangleF(tarjeta.Right - pad - ahora.Width + E(3), y, ahora.Width + E(4), hApp + E(4)), una);
                    Letras(g, (aviso.App ?? "").ToUpperInvariant(), fApp, gris, sombra, new RectangleF(x, y, anchoTexto - ahora.Width - E(6), hApp + E(4)), una);
                    y += hApp + E(1);
                    if (hTit > 0) { Letras(g, aviso.Titulo, fTit, blanco, sombra, new RectangleF(x, y, anchoTexto, hTit + E(4)), una); y += hTit; }
                    if (hTex > 0) Letras(g, aviso.Texto, fTex, texto, sombra, new RectangleF(x, y, anchoTexto, hTex + E(1)), sf);
                }
            }
            fApp.Dispose(); fTit.Dispose(); fTex.Dispose();
        }

        // Letras con una sombra suave debajo, para que se lean aunque el vidrio sea muy transparente
        void Letras(Graphics g, string t, Font f, Brush color, Brush sombra, RectangleF r, StringFormat sf)
        {
            float u = Math.Max(1, s);
            foreach (PointF d in new[] { new PointF(0, u), new PointF(-u * 0.7f, u * 0.7f), new PointF(u * 0.7f, u * 0.7f) })
                g.DrawString(t, f, sombra, new RectangleF(r.X + d.X, r.Y + d.Y, r.Width, r.Height), sf);
            g.DrawString(t, f, color, r, sf);
        }

        static GraphicsPath Redondo(RectangleF r, float radio)
        {
            GraphicsPath p = new GraphicsPath();
            float d = radio * 2;
            p.AddArc(r.X, r.Y, d, d, 180, 90);
            p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
            p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
            p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
            p.CloseFigure();
            return p;
        }

        const int BORDE = 30;      // se toma un poco mas de lo que tapa, para que el desenfoque no tenga borde

        static Bitmap Capturar(Rectangle zona)
        {
            try
            {
                Rectangle amplia = Rectangle.Inflate(zona, BORDE, BORDE);
                Bitmap foto = new Bitmap(amplia.Width, amplia.Height, PixelFormat.Format32bppArgb);
                using (Graphics g = Graphics.FromImage(foto)) g.CopyFromScreen(amplia.Location, Point.Empty, amplia.Size);
                return foto;
            }
            catch { return null; }
        }

        // borroso: 0 = nada, 1 = como viene, 3 = mucho
        static Bitmap Desenfocar(Bitmap foto, Size zona, double borroso)
        {
            if (foto == null) return null;
            try
            {
                Bitmap final = new Bitmap(zona.Width, zona.Height, PixelFormat.Format32bppArgb);
                if (borroso < 0.07)
                {
                    using (Graphics g = Graphics.FromImage(final)) g.DrawImage(foto, new Rectangle(0, 0, zona.Width, zona.Height), BORDE, BORDE, zona.Width, zona.Height, GraphicsUnit.Pixel);
                    return final;
                }
                // reducir mucho y volver a agrandar = desenfoque suave
                double paso = Math.Max(1.5, 14 * borroso);
                int w = Math.Max(2, (int)(foto.Width / paso)), h = Math.Max(2, (int)(foto.Height / paso));
                using (Bitmap chica = new Bitmap(w, h, PixelFormat.Format32bppArgb))
                using (Bitmap media = new Bitmap(w * 3, h * 3, PixelFormat.Format32bppArgb))
                {
                    using (Graphics g = Graphics.FromImage(chica)) { g.InterpolationMode = InterpolationMode.HighQualityBilinear; g.DrawImage(foto, 0, 0, w, h); }
                    using (Graphics g = Graphics.FromImage(media)) { g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = PixelOffsetMode.Half; g.DrawImage(chica, 0, 0, w * 3, h * 3); }
                    using (Graphics g = Graphics.FromImage(final))
                    {
                        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                        g.PixelOffsetMode = PixelOffsetMode.Half;
                        float fx = media.Width / (float)foto.Width, fy = media.Height / (float)foto.Height;
                        g.DrawImage(media, new Rectangle(0, 0, zona.Width, zona.Height), BORDE * fx, BORDE * fy, zona.Width * fx, zona.Height * fy, GraphicsUnit.Pixel);
                    }
                }
                return final;
            }
            catch { return null; }
        }

        // Pone la imagen con transparencia en la pantalla, en la altura y = arriba de la ventana.
        void Pintar(int y, byte opacidad)
        {
            IntPtr pantalla = GetDC(IntPtr.Zero), memoria = CreateCompatibleDC(pantalla), hb = IntPtr.Zero, viejo = IntPtr.Zero;
            try
            {
                hb = imagen.GetHbitmap(Color.FromArgb(0));
                viejo = SelectObject(memoria, hb);
                yActual = y;
                PUNTO destino = new PUNTO { x = xFinal, y = y }, origen = new PUNTO();
                TAM tam = new TAM { cx = ancho, cy = alto };
                MEZCLA m = new MEZCLA { BlendOp = 0, BlendFlags = 0, SourceConstantAlpha = opacidad, AlphaFormat = 1 };
                UpdateLayeredWindow(Handle, pantalla, ref destino, ref tam, memoria, ref origen, 0, ref m, 2);
            }
            finally
            {
                ReleaseDC(IntPtr.Zero, pantalla);
                if (hb != IntPtr.Zero) { SelectObject(memoria, viejo); DeleteObject(hb); }
                DeleteDC(memoria);
            }
        }

        protected override void Dispose(bool d)
        {
            if (d) { reloj.Dispose(); if (imagen != null) imagen.Dispose(); if (detras != null) detras.Dispose(); if (aviso.Icono != null) aviso.Icono.Dispose(); }
            base.Dispose(d);
        }

        [StructLayout(LayoutKind.Sequential)] struct PUNTO { public int x, y; }
        [StructLayout(LayoutKind.Sequential)] struct TAM { public int cx, cy; }
        [StructLayout(LayoutKind.Sequential, Pack = 1)] struct MEZCLA { public byte BlendOp, BlendFlags, SourceConstantAlpha, AlphaFormat; }
        [DllImport("user32.dll")] static extern bool UpdateLayeredWindow(IntPtr hwnd, IntPtr hdcDst, ref PUNTO pptDst, ref TAM psize, IntPtr hdcSrc, ref PUNTO pprSrc, int crKey, ref MEZCLA pblend, int dwFlags);
        [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr h);
        [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr h, IntPtr dc);
        [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
        [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
        [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc, IntPtr o);
        [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr o);
        [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
        [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr despues, int x, int y, int cx, int cy, uint f);
        [DllImport("user32.dll")] static extern uint GetDpiForSystem();
        [DllImport("user32.dll")] static extern void keybd_event(byte tecla, byte codigo, uint accion, UIntPtr extra);
    }
}
