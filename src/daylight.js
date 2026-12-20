/**
 * Luz del día: posición y color del sol según el reloj del juego.
 * Módulo puro (sin Three.js ni DOM), probado en test/daylight.test.js.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. El reloj
 * del HUD (main.js) va de las 17:30 a las 20:00 a razón de 1 minuto cada
 * 11 s. En julio, en Castelldefels (41.26 N), el sol está a ~40° a las 17:30
 * y se pone hacia las 21:25 por el oeste-noroeste, tras el macizo del Garraf.
 * El juego condensa el tramo final: a las 20:00 el sol queda bajo (~6°) y
 * dorado. Ejes del juego: −X oeste, +Z mar (sur), +Y arriba.
 */

/** Segundos de juego entre las 17:30 y las 20:00 (150 min × 11 s). */
export const DUSK_SECONDS = 1650

const lerp = (a, b, t) => a + (b - a) * t
const mixColor = (a, b, t) => a.map((v, i) => lerp(v, b[i], t))
const smooth = t => t * t * (3 - 2 * t)

/**
 * @param {number} time segundos de juego desde las 17:30
 * @returns {{dusk:number, dir:number[], sun:number[], sunIntensity:number,
 *   sky:number[], ground:number[], skyIntensity:number, fog:number[]}}
 *   dusk 0..1, dir vector unitario hacia el sol, colores RGB 0..1
 */
export function daylight(time) {
  const dusk = smooth(Math.min(1, Math.max(0, time / DUSK_SECONDS)))
  // Azimut de sur-suroeste a oeste-noroeste; elevación de 40° a 6°.
  const azimuth = lerp(-.27, -1.75, dusk)        // rad desde +Z hacia −X
  const elevation = lerp(.7, .105, dusk)
  const c = Math.cos(elevation)
  const dir = [Math.sin(azimuth) * c, Math.sin(elevation), Math.cos(azimuth) * c]
  return {
    dusk,
    dir,
    sun: mixColor([1, .94, .84], [1, .7, .42], dusk),
    sunIntensity: lerp(2.45, 1.75, dusk),
    sky: mixColor([.9, .96, 1], [.98, .85, .76], dusk),
    ground: mixColor([1, .86, .69], [.95, .72, .55], dusk),
    skyIntensity: lerp(1.72, 1.45, dusk),
    fog: mixColor([1, .98, .925], [1, .88, .76], dusk),
  }
}
