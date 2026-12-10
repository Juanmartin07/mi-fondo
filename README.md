# Mi fondo

Fondo de pantalla interactivo para Windows 10 y 11, estilo iPad / iPhone, que funciona con
[Lively Wallpaper](https://github.com/rocksdanister/lively) (gratis).

- Reloj gigante con **profundidad**: la montaña, el auto o la persona de la foto quedan delante de la hora.
- Modo **widgets**: calendario, clima, música con portada y barra de tiempo, fotos, batería y tus apps.
- **Centro de control** de vidrio: Wi-Fi, Bluetooth, modo avión, brillo, volumen, música, calculadora,
  cámara, reloj, proyectar, recortar pantalla y apagar (siempre pregunta antes).
- **Ajustes** con botones: no hace falta tocar archivos.
- **Actualizaciones** que avisan y nunca se instalan sin permiso; cada versión va firmada.

## Instalar

1. Descarga `Instalar-Mi-fondo.exe` de la [última versión](../../releases/latest).
2. Ábrelo. Si Windows dice "Windows protegió su PC": *Más información* > *Ejecutar de todas formas*
   (el instalador no tiene un certificado de pago).
3. Escribe tu ciudad para el clima y pulsa *Instalar*. Si no tienes Lively, se descarga solo.

Todo lo demás está en el [LEEME](LEEME.txt).

## Privacidad y seguridad

- Todo funciona en tu laptop. Las fotos se recortan en tu laptop y no se suben a ningún sitio.
- Internet solo se usa para el clima ([Open-Meteo](https://open-meteo.com)), para buscar la ciudad
  y para mirar una vez al día si hay versión nueva en este repositorio.
- El ayudante solo escucha dentro de la laptop (`localhost`), solo acepta al propio fondo y solo hace
  una lista cerrada de acciones: abrir las apps que elegiste, controlar la música y los botones del
  centro de control. Nunca abre documentos, carpetas ni enlaces web.
- Las actualizaciones se descargan solo de este repositorio y se comprueba su firma RSA antes de instalarlas.

## Cómo está hecho

| Carpeta | Qué hay |
|---|---|
| `mi-fondo/` | El fondo (HTML, CSS y JS), el ayudante (`ayudante.ps1`, `centro.ps1`) y lo que usa el instalador (`sistema/`). |
| `mi-fondo/sistema/incluidos/` | Los fondos incluidos, con su recorte. |
| `bandeja/` | El icono junto al reloj de Windows (`Mi fondo.exe`, C# sin dependencias). |
| `instalador/` | El instalador (Inno Setup 7). |
| `herramientas/` | Compilar, firmar, revisar privacidad y publicar una versión. |

Se instala en `%LOCALAPPDATA%\Programs\Mi fondo`. Lo de cada persona (fotos, fondos, posiciones y
ajustes) va en su subcarpeta `datos`, que las actualizaciones no tocan.

## Créditos

Fondos de [Pexels](https://www.pexels.com/license/): Marek Piwnicki, eberhard grossgasteiger, G Tan,
Nancy Yu, Adrian Roberts y Jae Park. Detalle en [mi-fondo/Licencias.txt](mi-fondo/Licencias.txt).

Licencia del código: MIT.
