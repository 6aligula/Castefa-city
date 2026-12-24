/**
 * Reguetón sintetizado para la discoteca de El Péndulo: ritmo dembow a
 * 95 pulsos por minuto, bajo, acordes y una melodía corta en La menor
 * (La m – Fa – Do – Sol). Todo con osciladores y ruido, sin archivos.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. El patrón
 * (`PATTERN`, `stepEvents`) es lógica pura y se prueba en Node; la parte de
 * Web Audio (`createReggaeton`) solo programa notas.
 */

export const BPM = 95
/** Duración de una semicorchea, s. */
export const STEP = 60 / BPM / 4
const midi = n => 440 * 2 ** ((n - 69) / 12)

/** Compás de 16 semicorcheas. Dembow: bombo a negras, caja en 3, 6, 11 y 14. */
export const PATTERN = {
  kick: [0, 4, 8, 12],
  snare: [3, 6, 11, 14],
  hat: [2, 6, 10, 14, 1, 5, 9, 13].sort((a, b) => a - b),
  bass: [0, 3, 6, 8, 11, 14]
}
/** Acordes por compás (notas MIDI): La m, Fa, Do, Sol. */
export const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]
// Melodía de cuatro compases (paso → nota MIDI).
const HOOK = [
  {0: 76, 3: 76, 6: 74, 8: 72, 11: 74},
  {0: 72, 3: 72, 6: 69, 10: 72, 12: 74},
  {0: 76, 3: 79, 6: 76, 8: 74, 11: 72},
  {0: 74, 3: 74, 6: 71, 8: 74, 14: 76}
]

/**
 * Qué suena en el paso `step` (contando desde el principio de la canción).
 * @param {number} step
 * @returns {{kick:boolean,snare:boolean,hat:boolean,bass:number|null,chord:number[]|null,lead:number|null}}
 *   frecuencias en Hz (bass, chord, lead) o null si no toca
 */
export function stepEvents(step) {
  const s = step % 16, bar = Math.floor(step / 16) % 4, chord = CHORDS[bar]
  return {
    kick: PATTERN.kick.includes(s),
    snare: PATTERN.snare.includes(s),
    hat: PATTERN.hat.includes(s),
    bass: PATTERN.bass.includes(s) ? midi(chord[0] - 12) : null,
    chord: s === 0 || s === 8 ? chord.map(midi) : null,
    // La melodía entra y sale: suena dos vueltas de cada tres.
    lead: Math.floor(step / 64) % 3 !== 2 && HOOK[bar][s] ? midi(HOOK[bar][s]) : null
  }
}

/**
 * Programa la canción en bucle sobre `out` mientras se llame a `update`.
 * @param {AudioContext} ctx
 * @param {AudioNode} out destino (el bus de la discoteca)
 * @param {AudioBuffer} noise ruido blanco para la caja y los platillos
 */
export function createReggaeton(ctx, out, noise) {
  let step = 0, next = 0

  function voice(type, freq, end, t, dur, vol, filter) {
    const src = type === 'noise' ? ctx.createBufferSource() : ctx.createOscillator()
    const gain = ctx.createGain()
    let node = src
    if (type === 'noise') src.buffer = noise
    else { src.type = type; src.frequency.setValueAtTime(freq, t); if (end) src.frequency.exponentialRampToValueAtTime(end, t + dur) }
    if (filter) {
      const f = ctx.createBiquadFilter()
      f.type = filter[0]; f.frequency.value = filter[1]; f.Q.value = filter[2] ?? .7
      src.connect(f); node = f
    }
    node.connect(gain).connect(out)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(vol, t + .004)
    gain.gain.exponentialRampToValueAtTime(.0001, t + dur)
    if (type === 'noise') src.start(t, Math.random() * (noise.duration - dur - .01))
    else src.start(t)
    src.stop(t + dur + .02)
  }

  function play(e, t) {
    if (e.kick) { voice('sine', 150, 42, t, .32, .9); voice('noise', 0, 0, t, .02, .25, ['lowpass', 900]) }
    if (e.snare) { voice('noise', 0, 0, t, .14, .42, ['bandpass', 1900, .9]); voice('triangle', 230, 170, t, .08, .2) }
    if (e.hat) voice('noise', 0, 0, t, .04, .1, ['highpass', 7500])
    if (e.bass) voice('sawtooth', e.bass, 0, t, STEP * 2.6, .32, ['lowpass', 420, 2])
    if (e.chord) for (const f of e.chord) voice('square', f, 0, t, STEP * 3.2, .045, ['lowpass', 1800])
    if (e.lead) voice('triangle', e.lead, 0, t, STEP * 2.2, .13)
  }

  /** Programa las notas de los próximos 0,2 s. */
  function update() {
    const now = ctx.currentTime
    if (next < now) next = now + .05
    while (next < now + .2) {
      play(stepEvents(step), next)
      step++
      next += STEP
    }
  }
  return {update}
}
