// "Mi fondo.exe": el icono junto al reloj de Windows.
// - Abre el ayudante (ayudante.ps1) escondido y lo vuelve a abrir si se cierra o si la laptop
//   vuelve de suspender y no responde.
// - Menu: Ajustes, Agregar fotos, Recargar fondo, Buscar actualizaciones, Ayuda, Salir.
// - Si se activa en Ajustes, muestra los avisos arriba como en el iPhone (ver Avisos.cs).
// - Con "--elegir fotos|fondos" solo muestra la ventana de Windows para elegir imagenes, las copia
//   a la carpeta de datos (convirtiendo las que el fondo no sabe mostrar) y se cierra.
// Se compila con el compilador que trae Windows: ver compilar.ps1.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Management;
using System.Net;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using Microsoft.Win32;

[assembly: AssemblyTitle("Mi fondo")]
[assembly: AssemblyProduct("Mi fondo")]
[assembly: AssemblyDescription("Fondo de pantalla interactivo: icono de la bandeja y ayudante")]
[assembly: AssemblyVersion("1.0.0.0")]

namespace MiFondo
{
    static class Programa
    {
        public static readonly string Sistema = Path.GetDirectoryName(Application.ExecutablePath);
        public static readonly string App = Path.GetDirectoryName(Sistema);
        public static readonly string Datos = Path.Combine(App, "datos");
        public static int Puerto = 47615;

        [STAThread]
        static int Main(string[] args)
        {
            LeerPuerto();
            if (args.Length == 2 && args[0] == "--elegir") return Elegir.DesdeAyudante(args[1]);
            bool nuevo;
            Mutex unico = new Mutex(true, "MiFondo.Bandeja", out nuevo);
            EventWaitHandle llamada = new EventWaitHandle(false, EventResetMode.AutoReset, "MiFondo.Bandeja.Abrir");
            if (!nuevo) { llamada.Set(); return 0; }   // ya estaba abierto: que muestre los Ajustes
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Bandeja b = new Bandeja(llamada);
            Application.Run();
            GC.KeepAlive(unico);
            GC.KeepAlive(b);
            return 0;
        }

        // El puerto sale del propio ayudante, para que nunca se descoordinen.
        static void LeerPuerto()
        {
            try
            {
                System.Text.RegularExpressions.Match m = System.Text.RegularExpressions.Regex.Match(
                    File.ReadAllText(Path.Combine(App, "ayudante.ps1")), @"(?m)^\$puerto\s*=\s*(\d+)");
                if (m.Success) Puerto = int.Parse(m.Groups[1].Value);
            }
            catch { }
        }

        // Pregunta algo al ayudante. Devuelve null si no responde.
        public static string Ayudante(string metodo, string ruta, string cuerpo, int espera)
        {
            try
            {
                HttpWebRequest r = (HttpWebRequest)WebRequest.Create("http://localhost:" + Puerto + "/" + ruta);
                r.Method = metodo;
                r.Timeout = espera;
                r.ReadWriteTimeout = espera;
                r.Headers["Origin"] = "https://bandeja.localhost";
                r.Proxy = null;
                if (cuerpo != null)
                {
                    byte[] b = Encoding.UTF8.GetBytes(cuerpo);
                    r.ContentLength = b.Length;
                    using (Stream s = r.GetRequestStream()) s.Write(b, 0, b.Length);
                }
                using (HttpWebResponse x = (HttpWebResponse)r.GetResponse())
                using (StreamReader l = new StreamReader(x.GetResponseStream(), Encoding.UTF8))
                    return l.ReadToEnd();
            }
            catch { return null; }
        }
    }

    class Bandeja
    {
        NotifyIcon icono;
        Control hilo = new Control();       // para volver al hilo de la ventana
        Process ayudante;
        Avisos avisos;
        bool saliendo;
        List<DateTime> arranques = new List<DateTime>();
        System.Windows.Forms.Timer reintento = new System.Windows.Forms.Timer();
        System.Windows.Forms.Timer despertar = new System.Windows.Forms.Timer();
        string rutaAyudante = Path.Combine(Programa.App, "ayudante.ps1");

        public Bandeja(EventWaitHandle llamada)
        {
            hilo.CreateControl();
            icono = new NotifyIcon();
            try { icono.Icon = new Icon(Path.Combine(Programa.Sistema, "icono.ico")); } catch { icono.Icon = SystemIcons.Application; }
            icono.Text = "Mi fondo";
            ContextMenuStrip m = new ContextMenuStrip();
            m.Items.Add("Ajustes", null, delegate { Ajustes(); });
            m.Items.Add("Agregar fotos", null, delegate { AgregarFotos(); });
            m.Items.Add("Recargar fondo", null, delegate { Recargar(); });
            m.Items.Add("Buscar actualizaciones", null, delegate { BuscarActualizacion(); });
            m.Items.Add("Ayuda", null, delegate { Ayuda(); });
            m.Items.Add(new ToolStripSeparator());
            m.Items.Add("Salir", null, delegate { Salir(); });
            m.Items[0].Font = new Font(m.Items[0].Font, System.Drawing.FontStyle.Bold);
            icono.ContextMenuStrip = m;
            icono.DoubleClick += delegate { Ajustes(); };
            icono.Visible = true;

            reintento.Tick += delegate { reintento.Stop(); IniciarAyudante(); };
            despertar.Interval = 8000;
            despertar.Tick += delegate { despertar.Stop(); RevisarAyudante(); };
            SystemEvents.PowerModeChanged += delegate (object s, PowerModeChangedEventArgs e) {
                if (e.Mode == PowerModes.Resume) hilo.BeginInvoke((MethodInvoker)delegate { despertar.Stop(); despertar.Start(); });
            };
            // Si alguien abre "Mi fondo" otra vez desde el menu Inicio, se muestran los Ajustes.
            Thread t = new Thread(delegate () {
                while (true) { llamada.WaitOne(); hilo.BeginInvoke((MethodInvoker)delegate { Ajustes(); }); }
            });
            t.IsBackground = true;
            t.Start();
            IniciarAyudante();
            try { avisos = new Avisos(hilo); } catch { }
        }

        // ---------- El ayudante ----------
        Process BuscarAyudante()
        {
            try
            {
                using (ManagementObjectSearcher b = new ManagementObjectSearcher("SELECT ProcessId, CommandLine FROM Win32_Process WHERE Name='powershell.exe'"))
                    foreach (ManagementObject o in b.Get())
                    {
                        string c = (o["CommandLine"] as string) ?? "";
                        if (c.IndexOf(rutaAyudante, StringComparison.OrdinalIgnoreCase) >= 0)
                            return Process.GetProcessById(Convert.ToInt32(o["ProcessId"]));
                    }
            }
            catch { }
            return null;
        }

        void IniciarAyudante()
        {
            if (saliendo) return;
            Process viejo = BuscarAyudante();
            if (viejo != null && Programa.Ayudante("GET", "estado", null, 3000) != null) { Vigilar(viejo); return; }
            if (viejo != null) { try { viejo.Kill(); viejo.WaitForExit(3000); } catch { } }
            // Si se cae una y otra vez, se espera un minuto antes de seguir probando.
            arranques.RemoveAll(delegate (DateTime d) { return (DateTime.Now - d).TotalMinutes > 2; });
            if (arranques.Count >= 5) { reintento.Interval = 60000; reintento.Start(); return; }
            arranques.Add(DateTime.Now);
            try
            {
                ProcessStartInfo i = new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, @"WindowsPowerShell\v1.0\powershell.exe"),
                    "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File \"" + rutaAyudante + "\" -Bandeja");
                i.UseShellExecute = false;
                i.CreateNoWindow = true;
                i.WorkingDirectory = Programa.App;
                Vigilar(Process.Start(i));
            }
            catch { reintento.Interval = 10000; reintento.Start(); }
        }

        void Vigilar(Process p)
        {
            ayudante = p;
            try
            {
                p.EnableRaisingEvents = true;
                p.Exited += delegate {
                    if (saliendo) return;
                    hilo.BeginInvoke((MethodInvoker)delegate { reintento.Interval = 3000; reintento.Stop(); reintento.Start(); });
                };
            }
            catch { reintento.Interval = 3000; reintento.Start(); }
        }

        // Tras suspender: si el ayudante no contesta, se vuelve a abrir.
        void RevisarAyudante()
        {
            if (saliendo || Programa.Ayudante("GET", "estado", null, 5000) != null) return;
            try { if (ayudante != null && !ayudante.HasExited) ayudante.Kill(); } catch { }
            if (ayudante == null || ayudante.HasExited) IniciarAyudante();
        }

        // ---------- Menu ----------
        static void MostrarEscritorio()
        {
            try
            {
                Type t = Type.GetTypeFromProgID("Shell.Application");
                object s = Activator.CreateInstance(t);
                t.InvokeMember("MinimizeAll", BindingFlags.InvokeMethod, null, s, null);
            }
            catch { }
        }

        void Aviso(string texto, ToolTipIcon tipo)
        {
            icono.BalloonTipTitle = "Mi fondo";
            icono.BalloonTipText = texto;
            icono.BalloonTipIcon = tipo;
            icono.ShowBalloonTip(6000);
        }

        void Ajustes()
        {
            MostrarEscritorio();
            if (Programa.Ayudante("POST", "pedir", "{\"que\":\"ajustes\"}", 5000) == null)
                Aviso("Se está abriendo, prueba otra vez en unos segundos.", ToolTipIcon.Info);
        }

        void AgregarFotos()
        {
            Elegir.Resultado r = Elegir.Mostrar("fotos");
            if (r == null) return;
            if (r.Agregadas.Count > 0)
            {
                Programa.Ayudante("POST", "pedir", "{\"que\":\"fotos\"}", 3000);
                Aviso(r.Agregadas.Count == 1 ? "Se agregó 1 foto. Haz clic en el widget de foto para elegirla."
                    : "Se agregaron " + r.Agregadas.Count + " fotos. Haz clic en el widget de foto para elegirlas.", ToolTipIcon.Info);
            }
            if (r.Errores.Count > 0) MessageBox.Show(string.Join("\n\n", r.Errores.ToArray()), "Mi fondo", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }

        static string BuscarLively()
        {
            string[] sitios = {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Programs\Lively Wallpaper\Lively.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Lively Wallpaper\Lively.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Lively Wallpaper\Lively.exe") };
            foreach (string s in sitios) if (File.Exists(s)) return s;
            return null;
        }

        void Recargar()
        {
            string lively = BuscarLively();
            if (lively == null) { Aviso("No encuentro Lively Wallpaper. Vuelve a instalar Mi fondo.", ToolTipIcon.Warning); return; }
            try { Process.Start(lively, "setwp --file reload"); } catch { }
            if (Programa.Ayudante("GET", "estado", null, 3000) == null) { RevisarAyudante(); IniciarAyudante(); }
        }

        void BuscarActualizacion()
        {
            Aviso("Buscando actualizaciones...", ToolTipIcon.Info);
            ThreadPool.QueueUserWorkItem(delegate {
                string r = Programa.Ayudante("POST", "actualizacion", "{\"buscar\":true}", 40000);
                hilo.BeginInvoke((MethodInvoker)delegate {
                    if (r == null) Aviso("No pude buscar ahora. Revisa tu conexión a internet y prueba más tarde.", ToolTipIcon.Warning);
                    else if (r.Contains("\"hay\":true")) { MostrarEscritorio(); Aviso("Hay una versión nueva. Mira el aviso en tu escritorio.", ToolTipIcon.Info); }
                    else if (r.Contains("\"sinRepositorio\":true")) Aviso("Esta copia de Mi fondo no busca actualizaciones.", ToolTipIcon.Info);
                    else Aviso("Ya tienes la versión más nueva.", ToolTipIcon.Info);
                });
            });
        }

        static void Ayuda()
        {
            try { Process.Start(Path.Combine(Programa.App, "LEEME.txt")); } catch { }
        }

        void Salir()
        {
            if (MessageBox.Show("¿Cerrar Mi fondo?\n\nEl fondo se sigue viendo, pero la música, las apps y las fotos no funcionarán hasta que lo vuelvas a abrir desde el menú Inicio (o al encender la laptop).",
                "Mi fondo", MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
            saliendo = true;
            try { if (avisos != null) avisos.Apagar(); } catch { }   // los avisos de Windows vuelven a salir como siempre
            Programa.Ayudante("POST", "salir", "{}", 2000);
            try { if (ayudante != null && !ayudante.HasExited && !ayudante.WaitForExit(2000)) ayudante.Kill(); } catch { }
            icono.Visible = false;
            Application.Exit();
        }
    }

    // ---------- Elegir imagenes ----------
    static class Elegir
    {
        public class Resultado { public List<string> Agregadas = new List<string>(); public List<string> Errores = new List<string>(); }

        // Las que el fondo sabe mostrar tal cual. Las demas (HEIC del iPhone, AVIF, TIFF...) se pasan a JPG.
        static readonly string[] Directas = { ".jpg", ".jpeg", ".jfif", ".png", ".webp", ".gif", ".bmp" };
        const int LadoMaximo = 4096;

        public static Resultado Mostrar(string para)
        {
            using (Form dueno = new Form())
            using (OpenFileDialog d = new OpenFileDialog())
            {
                dueno.TopMost = true; dueno.ShowInTaskbar = false; dueno.FormBorderStyle = FormBorderStyle.None;
                dueno.StartPosition = FormStartPosition.CenterScreen; dueno.Size = new Size(1, 1); dueno.Opacity = 0;
                dueno.Show(); dueno.Activate();
                d.Title = para == "fondos" ? "Elige las imágenes para tus fondos" : "Elige las fotos para Mi fondo";
                d.Filter = "Imágenes|*.jpg;*.jpeg;*.jfif;*.png;*.webp;*.heic;*.heif;*.avif;*.gif;*.bmp;*.tif;*.tiff|Todos los archivos|*.*";
                d.Multiselect = true;
                d.InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.MyPictures);
                if (d.ShowDialog(dueno) != DialogResult.OK) return null;
                return Copiar(d.FileNames, Path.Combine(Programa.Datos, para == "fondos" ? "fondos" : "fotos"));
            }
        }

        // Lo lanza el ayudante cuando pulsas "+ Agregar foto" en el fondo. Deja el resultado en datos\elegidas.json.
        public static int DesdeAyudante(string para)
        {
            Application.EnableVisualStyles();
            Resultado r = null;
            try { r = Mostrar(para); } catch (Exception e) { r = new Resultado(); r.Errores.Add("No se pudo abrir la ventana para elegir fotos (" + e.Message + ")."); }
            StringBuilder j = new StringBuilder("{\"cancelado\":" + (r == null ? "true" : "false") + ",\"agregadas\":[");
            if (r != null) j.Append(Lista(r.Agregadas));
            j.Append("],\"errores\":[");
            if (r != null) j.Append(Lista(r.Errores));
            j.Append("]}");
            try { File.WriteAllText(Path.Combine(Programa.Datos, "elegidas.json"), j.ToString(), new UTF8Encoding(false)); } catch { }
            return 0;
        }

        static string Lista(List<string> l)
        {
            List<string> p = new List<string>();
            foreach (string s in l) p.Add("\"" + s.Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\n", " ") + "\"");
            return string.Join(",", p.ToArray());
        }

        static string NombreLibre(string carpeta, string nombre, string extension)
        {
            string limpio = nombre;
            foreach (char c in Path.GetInvalidFileNameChars()) limpio = limpio.Replace(c, '_');
            string r = Path.Combine(carpeta, limpio + extension);
            for (int i = 2; File.Exists(r); i++) r = Path.Combine(carpeta, limpio + " (" + i + ")" + extension);
            return r;
        }

        public static Resultado Copiar(string[] archivos, string carpeta)
        {
            Resultado r = new Resultado();
            Directory.CreateDirectory(carpeta);
            foreach (string a in archivos)
            {
                string ext = Path.GetExtension(a).ToLowerInvariant();
                string nombre = Path.GetFileNameWithoutExtension(a);
                try
                {
                    string destino;
                    if (Array.IndexOf(Directas, ext) >= 0 && new FileInfo(a).Length < 30L * 1024 * 1024 && EsImagen(a))
                    {
                        destino = NombreLibre(carpeta, nombre, ext == ".jfif" ? ".jpg" : ext);
                        File.Copy(a, destino);
                    }
                    else
                    {
                        destino = NombreLibre(carpeta, nombre, ".jpg");
                        AJpg(a, destino);
                    }
                    File.SetLastWriteTime(destino, DateTime.Now);   // las nuevas salen primero en la galeria
                    r.Agregadas.Add(Path.GetFileName(destino));
                }
                catch (Exception)
                {
                    if (ext == ".heic" || ext == ".heif")
                        r.Errores.Add("No pude abrir \"" + Path.GetFileName(a) + "\". Es una foto del iPhone (HEIC) y este Windows no sabe leerla.\n" +
                            "Arreglo fácil: envíate la foto por WhatsApp o por correo y guárdala desde ahí (llega como JPG). " +
                            "O en el iPhone: Ajustes > Cámara > Formatos > Más compatible.");
                    else if (ext == ".avif")
                        r.Errores.Add("No pude abrir \"" + Path.GetFileName(a) + "\" (formato AVIF). Ábrela en el navegador, haz clic derecho > Guardar imagen como... y elige JPG o PNG.");
                    else
                        r.Errores.Add("No pude abrir \"" + Path.GetFileName(a) + "\". Puede que no sea una imagen o que esté dañada.");
                }
            }
            return r;
        }

        // Mira los primeros bytes: JPG, PNG, GIF, BMP o WEBP de verdad (no solo por el nombre).
        static bool EsImagen(string a)
        {
            byte[] b = new byte[12];
            int n;
            using (FileStream f = File.OpenRead(a)) n = f.Read(b, 0, 12);
            if (n < 12) return false;
            string t = Encoding.ASCII.GetString(b);
            return (b[0] == 0xFF && b[1] == 0xD8) || (b[0] == 0x89 && t.Substring(1, 3) == "PNG") || t.StartsWith("GIF8")
                || t.StartsWith("BM") || (t.StartsWith("RIFF") && t.Substring(8, 4) == "WEBP");
        }

        // Abre la imagen con lo que trae Windows, la gira si el telefono la guardo de lado,
        // la achica si es enorme y la guarda como JPG.
        static void AJpg(string origen, string destino)
        {
            BitmapSource img;
            int giro = 1;
            using (FileStream f = File.OpenRead(origen))
            {
                BitmapDecoder d = BitmapDecoder.Create(f, BitmapCreateOptions.PreservePixelFormat, BitmapCacheOption.OnLoad);
                BitmapFrame cuadro = d.Frames[0];
                giro = Orientacion(cuadro.Metadata as BitmapMetadata);
                img = cuadro;
            }
            double grados = giro == 6 ? 90 : giro == 3 ? 180 : giro == 8 ? 270 : 0;
            if (grados != 0) img = new TransformedBitmap(img, new RotateTransform(grados));
            double lado = Math.Max(img.PixelWidth, img.PixelHeight);
            if (lado > LadoMaximo) img = new TransformedBitmap(img, new ScaleTransform(LadoMaximo / lado, LadoMaximo / lado));
            if (img.Format != PixelFormats.Bgr24 && img.Format != PixelFormats.Bgr32) img = new FormatConvertedBitmap(img, PixelFormats.Bgr24, null, 0);
            JpegBitmapEncoder e = new JpegBitmapEncoder();
            e.QualityLevel = 92;
            e.Frames.Add(BitmapFrame.Create(img));
            string parte = destino + ".parte";
            using (FileStream s = File.Create(parte)) e.Save(s);
            File.Move(parte, destino);
        }

        static int Orientacion(BitmapMetadata m)
        {
            if (m == null) return 1;
            foreach (string q in new string[] { "/app1/ifd/{ushort=274}", "/ifd/{ushort=274}", "System.Photo.Orientation" })
            {
                try { object v = m.GetQuery(q); if (v != null) return Convert.ToInt32(v); } catch { }
            }
            return 1;
        }
    }
}
