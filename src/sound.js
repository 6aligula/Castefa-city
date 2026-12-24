/**
 * Sonido sintetizado con Web Audio: oleaje, viento, motor, motosierra, efectos
 * y el reguetón de la discoteca de El Péndulo (reggaeton.js).
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. No se
 * cargan archivos de audio: el juego debe funcionar sin conexión.
 */
import {createReggaeton} from './reggaeton.js'

// Everything is generated locally. A silent game never allocates an AudioContext.
/** Crea el mezclador de sonido; no reserva AudioContext hasta enable(true). */
export function createSound() {
  let ctx, master, noise, surf, foam, wind, motor, buzz, tyres, chainsaw, club
  let enabled = false, paused = false, suspendTimer, sawLevel = 0
  let distance = 0, foot = 1, nextBird = 5, previousSpeed = 0

  function channel(source, volume, pan = 0) {
    const level = ctx.createGain()
    level.gain.value = volume
    source.connect(level)
    if (pan && ctx.createStereoPanner) {
      const stereo = ctx.createStereoPanner()
      stereo.pan.value = pan
      level.connect(stereo).connect(master)
    } else level.connect(master)
    return level.gain
  }

  function air(type, frequency, pan) {
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter()
    source.buffer = noise
    source.loop = true
    filter.type = type
    filter.frequency.value = frequency
    filter.Q.value = 0.62
    source.connect(filter)
    const gain = channel(filter, 0, pan)
    source.start(0, Math.random() * noise.duration)
    return {gain, frequency: filter.frequency}
  }

  function engine(type) {
    const source = ctx.createOscillator()
    source.type = type
    const gain = channel(source, 0)
    source.start()
    return {gain, frequency: source.frequency}
  }

  /**
   * Motor de dos tiempos: diente de sierra a la frecuencia de explosión, con
   * su subarmónico, saturado y con la resonancia del escape; encima, el
   * siseo de la cadena, modulado por cada explosión.
   */
  function sawEngine() {
    const fire = ctx.createOscillator(), sub = ctx.createOscillator()
    fire.type = 'sawtooth'
    sub.type = 'square'
    const shaper = ctx.createWaveShaper(), curve = new Float32Array(1024)
    for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(3.2 * (i / 511.5 - 1))
    shaper.curve = curve
    const half = ctx.createGain()
    half.gain.value = .55
    fire.connect(shaper)
    sub.connect(half).connect(shaper)
    const low = ctx.createBiquadFilter(), exhaust = ctx.createBiquadFilter(), top = ctx.createBiquadFilter()
    low.type = 'highpass'; low.frequency.value = 85
    exhaust.type = 'peaking'; exhaust.frequency.value = 1150; exhaust.Q.value = 1.3; exhaust.gain.value = 10
    top.type = 'lowpass'; top.frequency.value = 4800
    shaper.connect(low).connect(exhaust).connect(top)
    const gain = channel(top, 0)
    const chain = ctx.createBufferSource(), hiss = ctx.createBiquadFilter(), pulse = ctx.createGain(), depth = ctx.createGain()
    chain.buffer = noise
    chain.loop = true
    hiss.type = 'bandpass'; hiss.frequency.value = 3300; hiss.Q.value = .8
    pulse.gain.value = 0
    depth.gain.value = .5
    fire.connect(depth).connect(pulse.gain)
    chain.connect(hiss).connect(pulse)
    const rattle = channel(pulse, 0)
    fire.start(); sub.start(); chain.start()
    return {gain, rattle, fire: fire.frequency, sub: sub.frequency, top: top.frequency}
  }

  function setup() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!Context) return false
    ctx = new Context()
    master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)
    noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 4.7), ctx.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    surf = air('lowpass', 470, -0.3)
    foam = air('bandpass', 1900, 0.36)
    wind = air('bandpass', 680, 0)
    tyres = air('lowpass', 1100, 0)
    motor = engine('triangle')
    buzz = engine('sine')
    chainsaw = sawEngine()
    // Bus de la discoteca: volumen y filtro según dónde esté el jugador.
    const muffle = ctx.createBiquadFilter(), level = ctx.createGain()
    muffle.type = 'lowpass'; muffle.frequency.value = 600
    level.gain.value = 0
    muffle.connect(level).connect(master)
    club = {level: level.gain, muffle: muffle.frequency, song: createReggaeton(ctx, muffle, noise)}
    return true
  }

  function fade() {
    master.gain.setTargetAtTime(enabled && !paused ? 0.54 : 0, ctx.currentTime, 0.022)
  }

  function enable(active) {
    if (!active && !ctx) return
    if (!ctx && !setup()) return
    clearTimeout(suspendTimer)
    enabled = !!active
    if (enabled) ctx.resume().catch(() => {})
    else suspendTimer = setTimeout(() => ctx.suspend().catch(() => {}), 145)
    fade()
  }

  // Short envelopes for both pitched sounds and filtered noise transients.
  function note(type, from, to, duration, volume, delay = 0, pan = 0, attack = 0.005) {
    const t = ctx.currentTime + delay
    const hiss = type === 'noise'
    const source = hiss ? ctx.createBufferSource() : ctx.createOscillator()
    const output = hiss ? ctx.createBiquadFilter() : source
    if (hiss) {
      source.buffer = noise
      output.type = 'lowpass'
      source.connect(output)
    } else source.type = type
    output.frequency.setValueAtTime(from, t)
    output.frequency.exponentialRampToValueAtTime(to, t + duration)
    const gain = channel(output, 0, pan)
    gain.setValueAtTime(0, t)
    gain.linearRampToValueAtTime(volume, t + attack)
    gain.exponentialRampToValueAtTime(0.00001, t + duration)
    if (hiss) source.start(t, Math.random() * (noise.duration - duration))
    else source.start(t)
    source.stop(t + duration + 0.01)
  }

  function play(name) {
    if (!enabled || paused) return
    switch (name) {
      case 'hit':
        note('sine', 235, 94, 0.19, 0.36)
        note('noise', 5100, 840, 0.15, 0.45)
        break
      case 'swing':
        note('noise', 620, 3300, 0.24, 0.3, 0.05, 0, 0.09)
        break
      case 'saw':
        // Acelerón del gatillo; el motor lo lleva update().
        note('noise', 700, 2600, .3, .18, 0, 0, .05)
        break
      case 'tajo':
        // La cadena entra en carne: chapoteo grave y chirrido.
        note('noise', 1400, 180, .38, .55)
        note('sawtooth', 210, 70, .32, .16)
        note('noise', 5200, 2400, .22, .22, .05)
        break
      case 'pincha':
        // El punzón entra: chasquido seco y húmedo.
        note('noise', 3800, 900, .12, .5)
        note('sine', 320, 120, .1, .3)
        break
      case 'muere':
        // Último pinchazo: golpe sordo y un quejido que se apaga.
        note('noise', 1200, 150, .5, .5)
        note('triangle', 300, 110, 1.1, .16, .08, 0, .05)
        break
      case 'orbita':
        // Te atrapa: zumbido grave que sube, como un tirón de gravedad.
        note('sine', 55, 220, 1.2, .4, 0, 0, .3)
        note('noise', 300, 2400, 1, .25, .1, 0, .4)
        break
      case 'bat':
        note('triangle', 520, 150, 0.12, 0.5)
        note('sine', 150, 52, 0.22, 0.5)
        note('noise', 6200, 700, 0.09, 0.5)
        break
      case 'point':
        note('sine', 659, 659, 0.29, 0.11)
        note('sine', 988, 988, 0.42, 0.1, 0.09)
        break
      case 'miss':
        note('triangle', 295, 141, 0.4, 0.12)
        break
      case 'jump':
        note('noise', 540, 2380, 0.26, 0.26, 0, 0, 0.026)
        break
      case 'click':
        note('sine', 912, 640, 0.08, 0.091)
        break
      case 'scoop':
        // La cuchilla de la pala entra en la arena.
        note('noise', 1100, 260, .45, .32, 0, 0, .06)
        break
      case 'dump':
        // La arena cae del cazo: rumor largo y golpe sordo.
        note('noise', 1800, 180, .9, .4, 0, 0, .08)
        note('sine', 90, 40, .35, .3, .12)
        break
      case 'enter':
        note('noise', 2800, 260, 0.15, 0.4)
        note('sine', 127, 48, 0.26, 0.31, 0.02)
        note('triangle', 44, 108, 0.66, 0.13, 0.11, 0, 0.17)
        break
    }
  }

  /**
   * @param {number} dt
   * @param {{time:number, speed:number, driving:boolean, beach:number, paused?:boolean, saw?:number, music?:{level:number,open:number}|null}} world
   *   saw: motosierra apagada (0), al ralentí (1) o cortando (2)
   *   music: reguetón de la discoteca, {level:0..1, open:0..1} (open 0 = oído desde fuera)
   */
  function update(dt, {time, speed, driving, beach, paused: pause, saw = 0, music = null}) {
    if (!enabled) return
    if (paused !== !!pause) {
      paused = !!pause
      fade()
    }
    if (paused) return
    const v = Math.abs(speed)
    const smooth = (param, value, k = 0.18) => param.setTargetAtTime(value, ctx.currentTime, k)
    sawSound(time, saw)
    const loud = music ? music.level : 0
    smooth(club.level, loud * 0.42, 0.25)
    smooth(club.muffle, 500 + 11500 * (music ? music.open : 0) ** 2, 0.25)
    if (loud > 0.01) club.song.update()
    const wave = (0.5 + 0.5 * Math.sin(time * 1.22 + 0.65 * Math.sin(time * 0.42))) ** 2
    const swell = beach * (0.86 + 0.14 * Math.sin(time * 0.73))
    smooth(surf.gain, swell * (0.18 + wave * 0.34))
    smooth(surf.frequency, 410 + 520 * wave)
    smooth(foam.gain, swell * (0.022 + wave * 0.12), 0.48)
    smooth(wind.gain, 0.029 + 0.009 * Math.sin(time * 0.77) + (driving ? 0 : v * 0.003))
    if (beach > 0.53 && !driving && time >= nextBird) {
      nextBird = time + 13 + Math.random() * 16
      const pan = Math.random() * 1.6 - 0.8, call = 870 + Math.random() * 190
      note('triangle', call * 1.34, call * 0.69, 0.57, 0.022, 0, pan, 0.098)
      note('sine', call * 1.2, call * 0.83, 0.4, 0.013, 0.36, pan, 0.06)
    }
    const rev = 46 + Math.min(v, 28) * 2.45 + (v % 9) * 3.2 + 0.8 * Math.sin(time * 15)
    const load = Math.min(1, Math.max(0, (v - previousSpeed) / Math.max(dt * 5, 0.001)))
    previousSpeed = v
    smooth(motor.frequency, rev, 0.085)
    smooth(buzz.frequency, rev * 2.008, 0.085)
    smooth(motor.gain, driving ? 0.072 + 0.046 * load : 0, 0.1)
    smooth(buzz.gain, driving ? 0.024 + 0.02 * load : 0, 0.1)
    smooth(tyres.gain, driving ? Math.min(0.26, v * 0.011) : 0)
    if (!driving && v > 0.4) {
      distance += v * dt
      if (distance > Math.min(1.62, 0.52 + v * 0.17)) {
        distance = 0
        foot *= -1
        note('noise', 3200 - 1650 * beach, 410, 0.13 + beach * 0.13, 0.19, 0, foot * 0.13)
        note('sine', 102 + foot * 6, 62, 0.15, 0.073 - beach * 0.041)
      }
    } else distance = 0
  }
  /** Arranca con dos tirones de cuerda, petardea al ralentí y chilla al cortar. */
  function sawSound(time, level) {
    const t = ctx.currentTime
    if (level && !sawLevel) {
      note('noise', 500, 2600, .2, .3, 0, 0, .03)
      note('noise', 600, 3000, .22, .34, .3, 0, .03)
      chainsaw.fire.setValueAtTime(70, t + .5)
    }
    const on = level > 0, starting = on && !sawLevel
    sawLevel = level
    // Al ralentí la explosión no es regular: unos 50 Hz que tiemblan.
    const rpm = level === 2 ? 178 + 12 * Math.sin(time * 23) : 47 + 5 * Math.sin(time * 7.3) + 4 * Math.random()
    const k = level === 2 ? .07 : .22, wait = starting ? .5 : 0
    chainsaw.fire.setTargetAtTime(on ? rpm : 18, t + wait, on ? k : .35)
    chainsaw.sub.setTargetAtTime(on ? rpm / 2 : 9, t + wait, on ? k : .35)
    chainsaw.top.setTargetAtTime(level === 2 ? 6500 : 3200, t, .1)
    chainsaw.gain.setTargetAtTime(!on ? 0 : level === 2 ? .2 : .12, t + wait, on ? .06 : .25)
    chainsaw.rattle.setTargetAtTime(!on ? 0 : level === 2 ? .26 : .07, t + wait, .08)
  }
  return {enable, update, play}
}
