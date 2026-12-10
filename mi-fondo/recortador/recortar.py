"""Crea los recortes para el efecto de profundidad de las fotos de "fondos".

Lo lanza el ayudante cuando hay fotos nuevas en datos\fondos. Todo se hace en esta laptop:
las fotos no se suben a ningun sitio.

Por cada foto guarda en "recortes":
  <foto>.objeto.webp    solo el animal, auto, persona...  (modelo BiRefNet)
  <foto>.paisaje.webp   todo menos el cielo               (modelo skyseg)
y apunta en indice.json cual de los dos parece mejor.
"""
import json
import os
import sys

import cv2
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps

AQUI = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(AQUI)
FONDOS = os.path.join(BASE, "datos", "fondos")
RECORTES = os.path.join(BASE, "datos", "recortes")
INDICE = os.path.join(RECORTES, "indice.json")
TIPOS = (".jpg", ".jpeg", ".jfif", ".png", ".webp", ".avif", ".gif", ".bmp")
LADO_MAXIMO = 2400
LADO_MINIMO = 1600
DUDA_MAXIMA = 0.035
MEDIA = np.array((0.485, 0.456, 0.406), np.float32)
DESVIACION = np.array((0.229, 0.224, 0.225), np.float32)

_sesiones = {}


def modelo(nombre):
    if nombre not in _sesiones:
        opciones = ort.SessionOptions()
        opciones.intra_op_num_threads = max(1, (os.cpu_count() or 4) // 2)  # deja aire a la laptop
        _sesiones[nombre] = ort.InferenceSession(
            os.path.join(AQUI, nombre + ".onnx"), opciones, providers=["CPUExecutionProvider"])
    return _sesiones[nombre]


def predecir(nombre, img, lado):
    """Devuelve la mascara (0 a 1) del tamano de la foto."""
    x = cv2.resize(img, (lado, lado), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    x = ((x - MEDIA) / DESVIACION).transpose(2, 0, 1)[None].astype(np.float32)
    s = modelo(nombre)
    y = s.run(None, {s.get_inputs()[0].name: x})[0].squeeze().astype(np.float32)
    if nombre == "birefnet-lite":
        y = 1 / (1 + np.exp(-y))
    else:
        y = (y - y.min()) / (y.max() - y.min() + 1e-6)
    h, w = img.shape[:2]
    return np.clip(cv2.resize(y, (w, h), interpolation=cv2.INTER_CUBIC), 0, 1)


def recorte_objeto(img):
    a = predecir("birefnet-lite", img, 1024)
    a = np.clip((a - 0.06) / 0.86, 0, 1)
    # Fuera las manchitas sueltas
    n, lab, stats, _ = cv2.connectedComponentsWithStats((a > 0.3).astype(np.uint8))
    if n > 1:
        areas = stats[1:, cv2.CC_STAT_AREA]
        buenas = 1 + np.flatnonzero(areas >= max(areas.max() * 0.02, a.size * 0.0004))
        zona = cv2.dilate(np.isin(lab, buenas).astype(np.uint8), np.ones((15, 15), np.uint8))
        a = a * zona
    return a


def recorte_paisaje(img):
    """Todo lo que no es cielo. None si no hay un cielo claro arriba."""
    cielo = predecir("skyseg", img, 320)
    h, w = cielo.shape
    if ((cielo > 0.15) & (cielo < 0.85)).mean() > DUDA_MAXIMA:
        return None  # el modelo no lo ve claro (fotos de estudio con fondo negro)
    if not 0.12 < (cielo > 0.5).mean() < 0.92 or (cielo[: max(2, h // 50)] > 0.5).mean() < 0.6:
        return None
    # Afina el borde con los colores reales de la foto, solo en una franja estrecha
    esc = min(1.0, 1400 / w)
    p = cv2.resize(img, None, fx=esc, fy=esc, interpolation=cv2.INTER_AREA)
    p = cv2.medianBlur(p, 3)
    c = cv2.resize(cielo, (p.shape[1], p.shape[0]))
    r = max(3, round(p.shape[1] / 150))
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
    m = np.where(c > 0.5, cv2.GC_PR_BGD, cv2.GC_PR_FGD).astype(np.uint8)
    m[cv2.erode((c > 0.5).astype(np.uint8), k) > 0] = cv2.GC_BGD
    m[cv2.erode((c <= 0.5).astype(np.uint8), k) > 0] = cv2.GC_FGD
    cv2.grabCut(p, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
    tierra = np.isin(m, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
    # El cielo tiene que llegar al borde de arriba; la tierra, al de abajo (fuera estrellas y pajaros)
    _, lab = cv2.connectedComponents(1 - tierra)
    arriba = np.setdiff1d(np.unique(lab[0]), [0])
    tierra = (~np.isin(lab, arriba)).astype(np.uint8)
    _, lab = cv2.connectedComponents(tierra)
    abajo = np.setdiff1d(np.unique(lab[-1]), [0])
    tierra = np.isin(lab, abajo).astype(np.float32)
    a = cv2.resize(tierra, (w, h), interpolation=cv2.INTER_CUBIC)
    a = cv2.GaussianBlur(a, (0, 0), max(0.7, 0.8 / esc))
    return np.clip((a - 0.3) / 0.55, 0, 1)


def elegir(objeto, paisaje):
    """Cual de los dos recortes usar si la persona no elige."""
    cubre = float((objeto > 0.5).mean())
    if paisaje is None:
        return "objeto" if cubre > 0.015 else "no"
    if cubre < 0.015:
        return "paisaje"
    # Contorno de la tierra fuera del objeto: un suelo de estudio es una linea recta
    # (o no hay suelo); montanas, arboles y edificios suben y bajan.
    h, w = paisaje.shape
    tierra = paisaje > 0.5
    perfil = np.argmax(tierra, axis=0)
    filas = np.clip(perfil + max(3, h // 60), 0, h - 1)
    suelto = tierra.any(axis=0) & (perfil < h * 0.97) & (objeto[filas, np.arange(w)] < 0.5)
    if suelto.mean() > 0.1 and float(np.std(perfil[suelto])) / h > 0.012:
        return "paisaje"
    return "objeto"


def tapar_mordiscos(objeto, paisaje):
    """Si los dos recortes ven casi lo mismo, rellena lo que le falte al objeto por dentro."""
    a, b = objeto > 0.5, paisaje > 0.5
    if (a & b).sum() < 0.9 * (a | b).sum():
        return objeto
    return np.maximum(objeto, cv2.GaussianBlur(cv2.erode(paisaje, np.ones((7, 7), np.uint8)), (0, 0), 1))


def guardar(img, a, destino):
    # Los bordes semitransparentes llevan color del fondo viejo: se les pone el del objeto
    s = max(1.5, img.shape[1] / 700)
    peso = np.where(a > 0.95, 1.0, 0.0).astype(np.float32)
    total = cv2.GaussianBlur(peso, (0, 0), s)[..., None]
    color = cv2.GaussianBlur(img.astype(np.float32) * peso[..., None], (0, 0), s) / np.maximum(total, 1e-4)
    mezcla = ((a > 0) & (a <= 0.95))[..., None] & (total > 0.01)
    rgb = np.where(mezcla, color, img).clip(0, 255).astype(np.uint8)
    rgba = np.dstack([rgb, (a * 255).round().astype(np.uint8)])
    rgba[a <= 0] = 0
    tmp = destino + ".tmp"
    Image.fromarray(rgba, "RGBA").save(tmp, "WEBP", quality=92, alpha_quality=100, method=4)
    os.replace(tmp, destino)


def leer_indice():
    try:
        with open(INDICE, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def escribir_indice(indice):
    tmp = INDICE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(indice, f, ensure_ascii=False, indent=1)
    os.replace(tmp, INDICE)


def huella(ruta):
    e = os.stat(ruta)
    return f"{e.st_size}-{int(e.st_mtime)}"


def main():
    for salida in (sys.stdout, sys.stderr):
        if salida:
            salida.reconfigure(errors="replace")
    os.makedirs(RECORTES, exist_ok=True)
    indice = leer_indice()
    fotos = [f for f in os.listdir(FONDOS) if f.lower().endswith(TIPOS)]
    fotos.sort(key=lambda f: -os.path.getmtime(os.path.join(FONDOS, f)))
    for f in fotos:
        ruta = os.path.join(FONDOS, f)
        marca = huella(ruta)
        if indice.get(f, {}).get("huella") == marca:
            continue
        dato = {"huella": marca, "objeto": False, "paisaje": False, "auto": "no"}
        try:
            im = ImageOps.exif_transpose(Image.open(ruta)).convert("RGB")
            im.thumbnail((LADO_MAXIMO, LADO_MAXIMO), Image.LANCZOS)
            if im.width < LADO_MINIMO:  # en fotos pequenas el borde saldria a escalones
                im = im.resize((LADO_MINIMO, round(im.height * LADO_MINIMO / im.width)), Image.LANCZOS)
            img = np.ascontiguousarray(np.asarray(im))
            objeto, paisaje = recorte_objeto(img), recorte_paisaje(img)
            dato["auto"] = elegir(objeto, paisaje)
            if paisaje is not None:
                objeto = tapar_mordiscos(objeto, paisaje)
            if (objeto > 0.5).mean() > 0.004:
                guardar(img, objeto, os.path.join(RECORTES, f + ".objeto.webp"))
                dato["objeto"] = True
            if paisaje is not None:
                guardar(img, paisaje, os.path.join(RECORTES, f + ".paisaje.webp"))
                dato["paisaje"] = True
        except Exception as e:  # una foto danada no debe parar a las demas
            print("ERROR", f, e, file=sys.stderr)
            dato["error"] = True
        indice[f] = dato
        escribir_indice(indice)
        print(f, dato["auto"], flush=True)


if __name__ == "__main__":
    main()
