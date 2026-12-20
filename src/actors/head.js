/**
 * Cabeza de las personas: cráneo, cara (ojos con esclerótica, iris y pupila,
 * párpados, cejas, nariz, labios, orejas), pelo, gorra y gafas de sol.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 * - Metros, +Z hacia delante; la cara mira a +Z. Centro de la cabeza ≈ y 1,65.
 * - Cada color usado aquí debe tener tipo de superficie: usa surfaceKinds()
 *   como `Shapes.kindOf` para que la piel, el pelo y los ojos se sombreen bien
 *   (actors/skin.js).
 * - La variedad de rasgos sale del id: no uses Math.random (las personas se
 *   cachean por id y deben ser siempre iguales).
 */
import * as THREE from 'three'
import { TAU, sin, cos, ink, white, navy } from './mesh.js'

/**
 * Escala de la cabeza respecto a su modelado (proporción real ≈ 1/7,5 de la
 * altura). Se aplica al final de head() alrededor de HEAD_PIVOT; hair.js y el
 * sombreado facial de skin.js usan la misma transformación.
 */
export const HEAD_SCALE = .88, HEAD_PIVOT = [0, 1.52, .03]
const sclera = 0xece3d6
/** Cuero cabelludo del detalle cercano [y, rx, rz, x, z]: hair.js apoya los mechones en él. */
export const SCALP = [[1.56, .07, .05, 0, -.05], [1.615, .1, .074, 0, -.04], [1.672, .106, .1, 0, -.016],
  [1.73, .1, .108, 0, 0], [1.772, .078, .088, 0, .006], [1.796, .036, .04, 0, .01]]
const irises = [0x4a2c1d, 0x6b4426, 0x2f5f78, 0x4f6a3a, 0x3a2418, 0x7a5a32]
const tmp = new THREE.Color(), lipTone = new THREE.Color(0xa24a44), shadowTone = new THREE.Color(0x3a1f18)

/** Labios: la piel teñida de rojo, más fuerte en pieles claras. */
export const lipColor = skin => tmp.set(skin).lerp(lipTone, .3).getHex()
/** Piel de la cabeza con barba: el mismo tono (un bit distinto) marcado como tipo 4. */
export const beardTone = skin => skin ^ 1
/** Párpado y pliegue: la piel algo más oscura. */
export const lidColor = skin => tmp.set(skin).lerp(shadowTone, .12).getHex()

/**
 * Clasificador de colores para Shapes.kindOf: 0 tela, 1 piel, 2 pelo, 3 brillo,
 * 4 piel con barba de pocos días (skin.js la dibuja en mandíbula y bigote).
 * @param {number} skin
 * @param {number} hair
 */
export function surfaceKinds(skin, hair) {
  const skinSet = new Set([skin, lipColor(skin), lidColor(skin)])
  const stubble = beardTone(skin)
  const gloss = new Set([sclera, ink, ...irises])
  return tint => skinSet.has(tint) ? 1 : tint === stubble ? 4 : tint === hair ? 2 : gloss.has(tint) ? 3 : 0
}

// Flat disc facing +Z (iris, pupil).
function disc(g, tint, x, y, z, r, n = 12) {
  g.face(tint, ...Array.from({ length: n }, (_, i) => [x + cos(i * TAU / n) * r, y + sin(i * TAU / n) * r, z]))
}

/**
 * Añade la cabeza a la malla (hueso actual de g).
 * @param {import('./mesh.js').Shapes} g
 * @param {number} id semilla de la persona
 * @param {number} skin color de piel
 * @param {number} hair color de pelo
 * @param {boolean} longHair melena recogida en coleta
 * @param {boolean} [beard] barba de pocos días
 */
export function head(g, id, skin, hair, longHair, beard = false) {
  const first = g.positions.length
  modelHead(g, id, skin, hair, longHair, beard)
  for (let i = first; i < g.positions.length; i += 3) {
    for (let k = 0; k < 3; k++) g.positions[i + k] = HEAD_PIVOT[k] + (g.positions[i + k] - HEAD_PIVOT[k]) * HEAD_SCALE
  }
}

function modelHead(g, id, skin, hair, longHair, beard) {
  const shades = id % 4 === 2 || id % 7 === 5
  const cap = id % 6 === 4
  const fine = g.detail > 1
  // Face width and jaw vary a little per person.
  const wide = 1 + ((id * 7) % 5 - 2) * .025, jaw = 1 + ((id * 3) % 5 - 2) * .04
  g.loft(beard ? beardTone(skin) : skin, [
    [1.512, .012, .014, 0, .06], [1.522, .034 * jaw, .034, 0, .058],
    [1.535, .052 * jaw, .056, 0, .05], [1.556, .07 * jaw, .076, 0, .034],
    [1.585, .084 * wide, .094, 0, .02], [1.625, .095 * wide, .102, 0, .018],
    [1.68, .097 * wide, .102, 0, .013], [1.725, .09 * wide, .096, 0, .008], [1.758, .064, .076]
  ], 10)
  // Nose: bridge, tip and nostril wings.
  g.loft(skin, [[1.6, .017, .01, 0, .118], [1.607, .019, .016, 0, .121], [1.622, .012, .014, 0, .121],
    [1.645, .008, .009, 0, .115], [1.66, .007, .005, 0, .111]], 6)
  if (fine) for (const s of [-1, 1]) disc(g, lidColor(skin), s * .007, 1.6, .1272, .003, 6)
  // Lips and the dark line between them.
  const lips = lipColor(skin)
  g.loft(lips, [[1.5805, .016, .006, 0, .108], [1.584, .02, .0075, 0, .1085], [1.588, .015, .005, 0, .1075]], 8)
  g.loft(lips, [[1.571, .012, .005, 0, .106], [1.575, .017, .0075, 0, .1075], [1.5795, .016, .006, 0, .108]], 8)
  g.box(0x5a2a24, 0, 1.5802, .1145, .028, .0013, .003)
  for (const s of [-1, 1]) {
    const x = s * .035
    // Ear: flattened shell with a darker inner fold.
    g.loft(skin, [[1.588, .005, .01, s * .097, -.006], [1.615, .011, .02, s * .101, -.01],
      [1.648, .009, .016, s * .099, -.012], [1.66, .004, .008, s * .097, -.01]], 6)
    if (shades) {
      // Sunglasses: rounded lenses on a thin frame, arms back to the ears.
      g.loft(ink, [[1.628, .026, .004, s * .036, .119], [1.645, .03, .005, s * .036, .1205], [1.659, .027, .004, s * .036, .12]], 8)
      g.rod(ink, [s * .066, 1.653, .112], [s * .099, 1.65, .02], .0028, 4)
    } else {
      // Eye: white ball set in the socket, iris and pupil, upper lid.
      g.loft(sclera, [[1.637, .008, .004, x, .104], [1.645, .0155, .0085, x, .106], [1.653, .008, .004, x, .104]], 8)
      disc(g, irises[id % irises.length], x, 1.645, .1148, .0068, fine ? 14 : 8)
      disc(g, ink, x, 1.645, .1151, .0032, 8)
      g.rod(lidColor(skin), [x - .0135, 1.653, .1065], [x + .0135, 1.6535, .1065], .0032, 5)
      g.rod(lidColor(skin), [x - .011, 1.637, .108], [x + .011, 1.637, .108], .0017, 4)
    }
    // Eyebrows: arched, thicker towards the nose.
    // Eyebrows: a thin arched strip lying on the brow, thicker by the nose.
    const brow = [[.015, 1.6655, .1185, .0042], [.03, 1.6685, .117, .0036], [.045, 1.668, .1125, .0028], [.059, 1.6635, .1045, .0016]]
    for (let k = 1; k < brow.length; k++) {
      const [a, b] = s > 0 ? [brow[k - 1], brow[k]] : [brow[k], brow[k - 1]]
      g.face(hair, [s * a[0], a[1] - a[3] / 2, a[2]], [s * b[0], b[1] - b[3] / 2, b[2]],
        [s * b[0], b[1] + b[3] / 2, b[2] - .001], [s * a[0], a[1] + a[3] / 2, a[2] - .001])
    }
  }
  if (shades) g.rod(ink, [-.008, 1.652, .124], [.008, 1.652, .124], .003, 4)
  if (fine && !cap) {
    // Close up: a snug scalp; the strand cards of hair.js give the volume.
    g.loft(hair, SCALP, 12)
  } else {
    // Nape and crown with an asymmetric swept fringe.
    g.loft(hair, [
      [1.55, .068, .046, 0, -.047], [1.615, .103, .066, 0, -.045],
      [1.685, .112, .094, 0, -.018], [1.747, .105, .11],
      [1.787, .075, .084, -.009, .018], [1.797, .045, .04, -.019, .025]
    ], 10)
    // Sideburns down to the ears.
    for (const s of [-1, 1]) g.box(hair, s * .095, 1.65, .02, .012, .05, .03)
    if (cap) {
      g.loft(white, [[1.686, .119, .124], [1.755, .121, .132], [1.811, .083, .096]], 10)
      // Curved visor, thin and tilted down a little.
    g.loft(navy, [[1.688, .085, .05, 0, .148], [1.696, .088, .055, 0, .146]], 10)
    } else {
      g.loft(hair, [
        [1.666, .076, .042, -.017, .071], [1.71, .105, .071, 0, .058],
        [1.79, .085, .065, -.013, .043], [1.818, .045, .045, -.045, .055]
      ], 7)
    }
  }
  if (longHair) {
    if (!fine) for (const s of [-1, 1]) g.loft(hair, [
      [1.482, .01, .016, s*.104, -.006], [1.596, .022, .044, s*.098, .011],
      [1.702, .019, .064, s*.083, .022]
    ], 6)
    g.loft(hair, [
      [1.386, .042, .039, -.015, -.15], [1.456, .068, .057, 0, -.158],
      [1.581, .052, .048, 0, -.148], [1.684, .054, .052, 0, -.1]
    ])
    g.rod(0xeb5844, [0, 1.6, -.138], [0, 1.585, -.152], .024, 8)
  }
}
