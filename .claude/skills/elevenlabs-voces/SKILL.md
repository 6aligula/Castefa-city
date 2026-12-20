---
name: elevenlabs-voces
description: Genera frases habladas de los personajes (Darío, etc.) con ElevenLabs TTS usando eleven_v4 / eleven_v4_turbo y audio tags para darles emoción. Úsala cuando pidan crear, regenerar o ajustar una voz o frase de un personaje.
---

# Voces de personajes con ElevenLabs

## Cómo generar
```
python3 .claude/skills/elevenlabs-voces/generar.py <voice_id> <nombre_archivo> "<texto con [tags]>"
```
- Guarda en `public/media/voces/<nombre_archivo>.mp3` (mp3 44.1 kHz 128 kbps).
- Clave: `11LABS_API_KEY` en `.env` (no está en git). No la imprimas ni la copies a ningún archivo. La variable empieza por dígito, así que no vale `source .env`: el script la lee del archivo.
- El plan admite como mucho **3 peticiones a la vez** (error 429 `concurrent_limit_exceeded`). En lotes, usa 2 hilos.
- La clave no tiene permiso `models_read`: no se puede listar modelos por API.
- Antes de commitear, reprodúcela (`afplay archivo.mp3`) y que el usuario la apruebe.

## Personajes
| Personaje | voice_id | Notas |
|---|---|---|
| Darío (`src/dario.js`) | `qEyjrCy8BOIjsqXzryqo` | El arrogante que nadie quiere. Rioplatense, chulo. Estabilidad 0.3. |

### Darío: set actual
- Los audios están en `public/media/voces/dario/dario_<categoria>_<n>.mp3`, uno por frase de `LINES` en `src/dario.js` (mismo orden, empezando en 1).
- `public/media/voces/dario/frases.json` guarda, para cada audio, el texto original y el texto con los tags que se envió.
- Tags por categoría (inicio … final):
  espera `[bored, smug]`…`[scoffs]` · saludo `[smug, condescending]`…`[mischievously]` · pide `[impatient, arrogant]` ·
  ego `[smug, self-satisfied]`…`[laughs]` · saque `[smug, showing off]`…`[laughs]` · insulto `[contemptuous, condescending]`…`[scoffs]` ·
  golpe `[mocking, arrogant]`…`[laughs]` · brazo `[mocking, arrogant]`…`[laughs]` · piropo `[warm, flirtatious, honeyed]` · lucirse `[loud, showing off, arrogant]`…`[laughs]` · susurro `[whispering, sleazy, lecherous]`…`[creepy chuckle]` · buena `[smug, showing off]` · mala `[annoyed, condescending]`…`[sighs]` ·
  partido `[slow, patronizing]` · punto `[smug, self-satisfied]` · fallo `[dismissive, contemptuous]`…`[sighs]` ·
  ganado `[smug, patronizing]`…`[laughs]` · perdido `[dismissive, arrogant]`…`[scoffs]` · adios `[dismissive, bored]`…`[scoffs]`
- Si cambia o se añade una frase en `dario.js`, regenera ese audio con los tags de su categoría y actualiza `frases.json`.

## Modelos (docs ElevenLabs, dic. 2026)
- `eleven_v4_turbo`: ~100 ms, 90+ idiomas, admite audio tags. **Modelo por defecto aquí.**
- `eleven_v4`: máxima calidad/expresividad, admite tags.
- `eleven_v3`, `eleven_v3_conversational` (tags), `eleven_multilingual_v2`, `eleven_flash_v2_5` (sin tags documentados).

## Audio tags (v4 / v4 Turbo)
Van entre corchetes, en inglés, justo antes del fragmento al que afectan.

- **Emoción / entrega:** `[excited]` `[happy]` `[curious]` `[sarcastic]` `[mischievously]` `[dismissive]` `[cute]` `[crying]` `[whispers]` `[whispering]` `[shouting]`
- **Reacciones no verbales:** `[laughs]` `[laughs harder]` `[starts laughing]` `[laughing hysterically]` `[giggles]` `[wheezing]` `[snorts]` `[sighs]` `[sigh]` `[frustrated sigh]` `[exhales]` `[happy gasp]` `[swallows]` `[gulps]` `[pauses]`
- **Efectos de sonido:** `[applause]` `[clapping]` `[gunshot]` `[explosion]`
- **Especiales (menos consistentes):** `[strong X accent]` (p. ej. `[strong Argentine accent]`), `[sings]`, `[woo]`, `[fart]`
- **Descriptivos libres:** la doc recomienda describir la voz: `[low, gravelly voice]`, `[smug, confident]`. La lista no es cerrada.

## Buenas prácticas
- Nada de SSML ni `<break>`: pausas con `...`, comas y `[pauses]`. Mayúsculas = énfasis.
- Los tags funcionan mejor si la voz ya tiene esa entrega; no fuerces tags juguetones en voces serias.
- No pongas acento con tag si la voz ya es del acento: puede exagerarlo.
- `stability` baja (0.3–0.4) = más expresiva; alta (0.6+) = más estable. `similarity_boost` ~0.75–0.85.
- La doc de v4 dice que `style` y `speed` no se aplican en v4: no los uses.
- `language_code: "es"` para fijar el idioma. `seed` ayuda a repetir una toma (no garantiza).
- Frases muy cortas varían mucho: genera varias tomas y elige.

Fuentes: elevenlabs.io/docs/models, /docs/overview/capabilities/text-to-speech/eleven-v4, /docs/best-practices/prompting/eleven-v3, /docs/api-reference/text-to-speech/convert
