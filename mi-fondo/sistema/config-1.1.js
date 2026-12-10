// Valores de fabrica de Mi fondo 1.1. Solo sirven para saber que habias cambiado tu en esa version.
/* ============================================================
   CONFIGURACIÓN DE MI FONDO
   Este es el único archivo que necesitas tocar.

   Reglas para no romperlo:
   - Cambia solo lo que está después de los dos puntos (:)
   - No borres las comas del final de cada línea
   - Los textos y colores van entre comillas: "así"
   - Los números van sin comillas: 38
   - Sí / No se escribe:  true / false
   - Guarda (Ctrl+S) y haz doble clic en "Recargar fondo.cmd"

   OJO: lo que cambias en pantalla con "Editar" y guardas con "Listo" MANDA
   sobre este archivo. Si cambias aquí algo de la hora, los colores o los
   sitios y no se nota, entra en Editar > Restablecer > Listo.
   ============================================================ */

const CONFIG_11 = {

  // ---------- MODO ----------
  // "reloj"   = siempre empieza con el reloj gigante
  // "widgets" = siempre empieza con la cuadrícula estilo iPad
  // "ultimo"  = empieza con el último que elegiste con el botón
  modoInicial: "ultimo",

  // El botón pequeño para cambiar de modo
  botonModo: {
    mostrar: true,
    esquina: "arriba-derecha",  // "arriba-derecha", "arriba-izquierda", "abajo-derecha", "abajo-izquierda"
  },

  // ---------- MODO EDICIÓN ----------
  edicion: {
    boton: true,               // el botón del lápiz
    mantenerPresionado: true,  // también se entra manteniendo presionado un widget o la hora
  },

  // ---------- IMÁGENES ----------
  // La foto original. Van en esta misma carpeta (mi-fondo).
  // Las demás van en la carpeta "fondos" y se eligen con Editar > Cambiar fondo.
  imagenes: {
    fondo: "fondo.jpg",      // la foto completa
    sujeto: "sujeto.png",    // la misma foto con el cielo quitado

    // Si la foto no es 16:9 se recorta para llenar la pantalla.
    // Aquí eliges qué parte se conserva. Se aplica a las dos imágenes.
    // Ejemplos: "center center", "center top", "center bottom", "left center"
    encuadre: "center top",

    // Foto de la carpeta "fondos" con la que empezar si aún no elegiste ninguna en pantalla.
    // "" = la original. Ejemplo: "10.jpg"
    fondoElegido: "",

    // Ajustes para una foto concreta (lo mismo que hay en Editar > Estilo). Una línea por foto:
    //   profundidad: "objeto", "paisaje" o "no"
    //   color:       color de la hora, ej. "#ffd60a", o "auto"
    //   letras:      las de los widgets: "blancas", "negras" o "auto"
    porFoto: {
      // "10.jpg": { profundidad: "paisaje", color: "#ffd60a", letras: "auto" },
    },
  },

  // ---------- RELOJ ----------
  reloj: {
    estilo: "solido",        // "solido", "contorno", "degradado" o "vidrio"
    color: "auto",           // "auto" = blanco o negro según la foto. O uno fijo: "#ffffff", "#0b1a3a"...
    degradadoHasta: "",      // segundo color del degradado, ej. "#ff6fae" ("" = se elige solo)
    vidrioIntensidad: 0.15,  // vidrio: 0 = casi invisible, 0.15 = como el iPhone, 1 = casi blanco sólido
    vidrioDeformar: true,    // vidrio: true = la foto se dobla en los bordes, false = sin doblarse
    opacidad: 1,             // 1 = sólido, 0.6 = algo transparente

    formato24h: true,        // true = empieza en 24h, false = empieza en 12h
    clicCambiaFormato: true, // true = al hacer clic en el reloj cambia entre 12h y 24h

    tamano: 38,              // alto de los números, en % del alto de la pantalla
    arriba: 13.5,            // distancia desde el borde de arriba, en %
                             // (súbelo para que las montañas tapen más números)
    horizontal: 50,          // 50 = centrado, 40 = más a la izquierda, 60 = más a la derecha

    // Fuentes incluidas: "Barlow Condensed", "Inter", "Nunito", "Source Serif 4", "Bebas Neue"
    // "Inter" y "Nunito" son más anchas: si las pones aquí, baja tamano a 26.
    // También sirve cualquier fuente instalada en Windows, ej. "Impact"
    fuente: "Barlow Condensed",
    grosor: 600,             // de 200 (fina) a 900 (muy gruesa)
    separacion: -1,          // espacio entre números: 0 normal, 1 más separados, -1 más juntos
  },

  // ---------- FECHA (encima del reloj) ----------
  fecha: {
    mostrar: true,
    color: "auto",           // "auto" = igual que la hora. O uno fijo: "#ffffff"
    tamano: 2.7,             // alto de la letra, en % del alto de la pantalla
  },

  // ---------- WIDGETS DEL MODO RELOJ (los de un lado) ----------
  widgets: {
    calendario: true,        // true = se ve, false = se oculta
    bateria: true,
    musica: true,

    color: "auto",           // textos y dibujos: "auto" = según la foto. O uno fijo: "#ffffff"
    colorHoy: "#17343f",     // color del número dentro del círculo de hoy
    opacidad: 1,             // más bajo = más discretos

    // Efecto vidrio
    vidrio: true,            // false = sin tarjeta detrás, solo los textos
    vidrioColor: "rgba(255, 255, 255, 0.13)", // el último número es cuánto se nota: 0 nada, 1 sólido
    vidrioDesenfoque: 14,    // cuánto se difumina lo de atrás (0 = nada)
    esquinas: 1.5,           // redondeo de las esquinas (0 = cuadradas)

    agrandarAlPasar: 1.04,   // al pasar el mouse: 1 = no crece, 1.04 = 4% más grande

    lado: "izquierda",       // "izquierda" o "derecha"
    margen: 2.2,             // distancia al borde del lado, en % del ancho
    arriba: 8,               // distancia desde arriba, en % del alto
    escala: 1,               // 1 = normal, 1.2 = 20% más grandes, 0.8 = más pequeños

    // Tamaño de cada uno, en % del alto de la pantalla. El contenido se adapta solo.
    // (En pantalla: Editar, y arrastra el punto azul de su esquina.)
    tamanoCalendario: { ancho: 27.2, alto: 27 },
    tamanoBateria:    { ancho: 27.2, alto: 7.8 },
    tamanoMusica:     { ancho: 27.2, alto: 15.3 },

    semanaEmpieza: "lunes",  // "lunes" o "domingo"
  },

  // ---------- MODO WIDGETS (la cuadrícula) ----------
  tablero: {
    // La pantalla se divide en casillas cuadradas: 12 columnas y 6 filas.
    // Cada widget dice en qué casilla empieza y cuántas ocupa:
    //
    //   columna  1  2  3 | 4  5  6  7  8  9 | 10 11 12
    //   fila 1   hora y  |                  |  clima
    //   fila 2   calen-  |   foto grande    |
    //   fila 3   dario   |                  |
    //   fila 4   - - - - - - - - - - - - - -|
    //   fila 5     íconos de apps           |  música
    //   fila 6                              |
    //
    // Para ocultar uno: mostrar: false.
    // Para moverlo cambia columna y fila; para agrandarlo, ancho y alto.
    // Si dos ocupan la misma casilla, se tapan.
    relojCalendario: { mostrar: true, columna: 1,  fila: 1, ancho: 3, alto: 3 },
    clima:           { mostrar: true, columna: 10, fila: 1, ancho: 3, alto: 4 },
    musica:          { mostrar: true, columna: 10, fila: 5, ancho: 3, alto: 2 },

    // Foto: haz clic en el widget para elegir una de la carpeta "fotos".
    // fotoFija: si escribes un nombre (ej. "playa.jpg") se usa siempre esa y el clic no la cambia.
    // encuadre: qué parte se ve si no cabe entera: "center center", "center top", "left center"...
    fotoGrande:      { mostrar: true, columna: 4,  fila: 1, ancho: 6, alto: 3, fotoFija: "", encuadre: "center center" },

    // Zona de los íconos de apps (la lista de apps está más abajo, en "apps").
    // porFila: cuántos íconos por fila. tamano: tamaño del ícono (si no caben, se encogen solos).
    iconos:          { mostrar: true, columna: 1,  fila: 4, ancho: 9, alto: 3, porFila: 5, tamano: 10, nombres: true, maximo: 10 },

    // DESACTIVADOS. Para volver a poner alguno:
    //   1. pon mostrar: true
    //   2. en "iconos" (arriba) cambia ancho: 9 por ancho: 6, para dejarle sitio
    // En ese hueco caben: el reloj de agujas, o la foto mediana, o la batería con la frase debajo.
    relojAnalogico:  { mostrar: false, columna: 7, fila: 4, ancho: 3, alto: 3, segundero: true },
    bateria:         { mostrar: false, columna: 7, fila: 4, ancho: 3, alto: 2 },
    frase:           { mostrar: false, columna: 7, fila: 6, ancho: 3, alto: 1 },
    fotoMediana:     { mostrar: false, columna: 7, fila: 4, ancho: 3, alto: 3, fotoFija: "", encuadre: "center center" },

    columnas: 12,
    filas: 6,
    arriba: 5.5,             // distancia desde arriba, en % del alto
    espacio: 2.4,            // separación entre widgets

    oscurecerFondo: 0.35,    // 0 = foto normal, 1 = todo negro
    vidrioColor: "rgba(10, 18, 22, 0.5)", // vidrio oscuro; el último número es cuánto se nota
    vidrioColorClaro: "rgba(255, 255, 255, 0.72)", // el vidrio que se usa con fotos claras
    vidrioDesenfoque: 20,    // cuánto se difumina lo de atrás (0 = nada)
    esquinas: 3.4,           // redondeo de las esquinas
    agrandarAlPasar: 1.015,  // al pasar el mouse: 1 = no crece

    color: "auto",           // textos: "auto" = según la foto. O uno fijo: "#ffffff"
    colorHoy: "#17262c",     // color del número del día de hoy
    fuente: "Source Serif 4", // letra de la hora, el calendario y la frase (o "Inter", "Bebas Neue"...)
  },

  // ---------- APPS ----------
  // Lo fácil: en pantalla, Editar > "+ Agregar app". Ahí también las quitas (–) y las ordenas.
  // OJO: en cuanto cambias algo en pantalla manda esa lista, no esta.
  // Para volver a esta: Editar > Restablecer > Listo (en el modo widgets).
  //
  // Una línea por app. El orden de la lista es el orden en pantalla.
  //
  //   nombre  el texto que sale debajo del ícono (no repitas nombres)
  //   ruta    cuál app abrir. Sirve cualquiera de estas dos:
  //             - su nombre EXACTO en el menú Inicio:  "Google Chrome"
  //               (si puede llamarse de varias formas, sepáralas con | : "Telegram|Telegram Desktop".
  //               Un * al final vale por cualquier final: "Adobe Photoshop 2*")
  //             - la ruta de su .exe, con barras /  :  "C:/Program Files/VideoLAN/VLC/vlc.exe"
  //   icono   "" = el ícono real de la app (se crea solo en la carpeta "iconos").
  //           O el nombre de una imagen tuya guardada en "iconos", ej. "mi-icono.png"
  //
  // Solo salen las que están instaladas en esta laptop, y como mucho "maximo" (arriba, en iconos).
  // Para quitar una app borra su línea, o pon // delante para guardarla.
  // Por seguridad, el ayudante SOLO abre las apps de la cuadrícula (nunca documentos, carpetas ni enlaces).
  apps: [
    { nombre: "WhatsApp",      ruta: "WhatsApp", icono: "" },
    { nombre: "Spotify",       ruta: "Spotify", icono: "" },
    { nombre: "Chrome",        ruta: "Google Chrome", icono: "" },
    { nombre: "Edge",          ruta: "Microsoft Edge", icono: "" },
    { nombre: "Word",          ruta: "Word", icono: "" },
    { nombre: "Excel",         ruta: "Excel", icono: "" },
    { nombre: "PowerPoint",    ruta: "PowerPoint", icono: "" },
    { nombre: "Photoshop",     ruta: "Adobe Photoshop 2*", icono: "" },
    { nombre: "Illustrator",   ruta: "Adobe Illustrator 2*", icono: "" },
    { nombre: "Discord",       ruta: "Discord", icono: "" },
    { nombre: "Telegram",      ruta: "Telegram|Telegram Desktop", icono: "" },
    { nombre: "Steam",         ruta: "Steam", icono: "" },
    { nombre: "VS Code",       ruta: "Visual Studio Code", icono: "" },
    { nombre: "Netflix",       ruta: "Netflix", icono: "" },
    { nombre: "Firefox",       ruta: "Firefox|Mozilla Firefox", icono: "" },
    { nombre: "Archivos",      ruta: "Explorador de archivos|File Explorer", icono: "" },
    { nombre: "Configuración", ruta: "Configuración|Settings", icono: "" },
    { nombre: "Terminal",      ruta: "Terminal|Windows Terminal", icono: "" },
    { nombre: "Fotos",         ruta: "Fotos|Photos|Fotos de Microsoft|Microsoft Photos", icono: "" },
    { nombre: "Calculadora",   ruta: "Calculadora|Calculator", icono: "" },
  ],

  // ---------- CLIMA ----------
  // La pone el instalador. Para otra ciudad: búscala en Google Maps, clic derecho y copia los dos números.
  clima: {
    nombre: "",
    latitud: null,
    longitud: null,
    actualizarCadaMinutos: 30,  // mínimo 10
  },

  // ---------- FRASE ----------
  // Si tu frase lleva comillas dentro, usa estas: « »
  frase: {
    texto: "Las mejores vistas llegan después de la subida más difícil.",
    autor: "",               // opcional
  },

  // ---------- MÚSICA (en los dos modos) ----------
  // La canción y la portada llegan solas desde Lively (Spotify, YouTube...).
  musica: {
    // Texto gris. {equipo} = el nombre de tu laptop, {app} = Spotify, Chrome...
    subtitulo: "Escuchando en {equipo}",
    sinMusica: "Nada sonando",  // texto cuando no hay ninguna canción
    fondo: "#000000",           // negro. Para vidrio muy oscuro: "rgba(0, 0, 0, 0.7)"
    marquesina: true,           // el título se mueve si no cabe. false = se corta con ...
    marquesinaDescanso: 20,     // segundos que descansa entre vuelta y vuelta (con batería, el triple)

    // Estos tres necesitan "Activar botones de musica.cmd" abierto:
    botones: true,              // anterior / pausa / siguiente
    progreso: true,             // la barra de tiempo (clic o arrastrar = adelantar o atrasar)
    botonSalida: true,          // el ícono para elegir bocinas o audífonos
  },

  // ---------- ESPACIO PARA EL DOCK ----------
  // Franja de abajo donde nunca se ponen widgets, en % del alto.
  // Si no caben, los widgets se encogen solos.
  espacioDock: 14,
};
