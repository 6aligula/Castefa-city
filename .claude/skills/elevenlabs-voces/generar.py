#!/usr/bin/env python3
"""Genera una frase con ElevenLabs y la guarda en public/media/voces/<nombre>.mp3.

Uso: python3 .claude/skills/elevenlabs-voces/generar.py <voice_id> <nombre> "<texto con [tags]>"
     [--model eleven_v4_turbo] [--stability 0.35] [--similarity 0.8] [--lang es] [--seed N]
La clave se lee de 11LABS_API_KEY en el .env de la raíz (nunca la imprimas).
"""
import argparse, json, pathlib, sys, urllib.error, urllib.request

raiz = pathlib.Path(__file__).resolve().parents[3]
p = argparse.ArgumentParser()
p.add_argument("voice_id"); p.add_argument("nombre"); p.add_argument("texto")
p.add_argument("--model", default="eleven_v4_turbo")
p.add_argument("--stability", type=float, default=0.35)
p.add_argument("--similarity", type=float, default=0.8)
p.add_argument("--lang", default="es")
p.add_argument("--seed", type=int)
a = p.parse_args()

clave = next((l.split("=", 1)[1].strip().strip('"') for l in (raiz / ".env").read_text().splitlines()
              if l.startswith("11LABS_API_KEY=")), None)
if not clave: sys.exit("Falta 11LABS_API_KEY en .env")

body = {"text": a.texto, "model_id": a.model, "language_code": a.lang,
        "voice_settings": {"stability": a.stability, "similarity_boost": a.similarity}}
if a.seed is not None: body["seed"] = a.seed
req = urllib.request.Request(
    f"https://api.elevenlabs.io/v1/text-to-speech/{a.voice_id}?output_format=mp3_44100_128",
    data=json.dumps(body).encode(), headers={"xi-api-key": clave, "Content-Type": "application/json"})
try:
    datos = urllib.request.urlopen(req).read()
except urllib.error.HTTPError as e:
    sys.exit(f"Error {e.code}: {e.read()[:400].decode(errors='replace')}")
salida = raiz / "public/media/voces" / f"{a.nombre}.mp3"
salida.parent.mkdir(parents=True, exist_ok=True)
salida.write_bytes(datos)
print(salida.relative_to(raiz), len(datos), "bytes")
