/**
 * Follaje fotográfico: copas de árbol hechas con tarjetas transparentes
 * cruzadas que muestran racimos de ramitas reales (ambientCG, CC0).
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 * - La textura de racimos se compone al arrancar sobre un canvas a partir de
 *   las fotos de ramitas (media.js › sprites): mitad izquierda, hoja pequeña
 *   (árboles de calle); mitad derecha, ramas de conífera (pino piñonero).
 * - Las normales de cada tarjeta apuntan hacia fuera del centro de la copa:
 *   así la copa se ilumina como un volumen y no como planos sueltos.
 * - Las tarjetas van en un Batch aparte (`b.foliage`) con su propio material;
 *   si no existe, cityprops.js › tree() dibuja las copas macizas de antes.
 */
import * as T from 'three'
import {random} from './shapes.js'

// Sprite rectangles in the 1024 × 1024 atlases [x, y, w, h].
const SPRIGS = [[80, 60, 200, 420], [390, 60, 220, 420], [740, 80, 200, 400],
  [90, 570, 210, 400], [480, 580, 170, 380], [740, 570, 200, 400]]
const BRANCHES = [[290, 70, 440, 200], [80, 320, 840, 300], [40, 650, 920, 350]]

/**
 * Compone la textura de racimos.
 * @param {HTMLImageElement} leaves atlas de ramitas de hoja pequeña
 * @param {HTMLImageElement} needles atlas de ramas de conífera
 */
function clusterTexture(leaves, needles) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const g = c.getContext('2d')
  const rng = random(77)
  // Broadleaf cluster: sprigs radiating from the middle, darker inside.
  for (let i = 0; i < 46; i++) {
    const [sx, sy, sw, sh] = SPRIGS[i % SPRIGS.length]
    // Every sprig must end inside its 512 px cell, or the card shows a cut edge.
    const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * 120
    const s = Math.min(.42 + rng() * .3, (236 - d) / sh)
    g.save()
    g.translate(256 + Math.cos(a) * d, 256 + Math.sin(a) * d * .9)
    g.rotate(a + Math.PI / 2 + (rng() - .5) * .9)
    g.filter = `brightness(${(.62 + .5 * d / 150 + rng() * .12).toFixed(2)})`
    g.drawImage(leaves, sx, sy, sw, sh, -sw * s / 2, -sh * s, sw * s, sh * s)
    g.restore()
  }
  // Stone pine tuft: needle branches fanning out in a flattened disc.
  for (let i = 0; i < 30; i++) {
    const [sx, sy, sw, sh] = BRANCHES[i % BRANCHES.length]
    const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * 60
    const s = Math.min(.22 + rng() * .14, (236 - d) / sw)
    g.save()
    g.translate(768 + Math.cos(a) * d, 256 + Math.sin(a) * d * .6)
    g.rotate(a + (rng() - .5) * .5)
    g.filter = `brightness(${(.7 + rng() * .35).toFixed(2)})`
    g.drawImage(needles, sx, sy, sw, sh, 0, -sh * s / 2, sw * s, sh * s)
    g.restore()
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

let material = null

/**
 * Prepara el material del follaje. Llamar una vez con los sprites cargados.
 * @param {{leaves:T.Texture, needles:T.Texture}} sprites
 */
export function initFoliage(sprites) {
  material = new T.MeshStandardMaterial({
    map: clusterTexture(sprites.leaves.image, sprites.needles.image),
    vertexColors: true,
    alphaTest: .42,
    alphaToCoverage: true,
    side: T.DoubleSide,
    roughness: .85,
    metalness: 0,
    envMapIntensity: .6,
  })
}

/** Material del follaje, o null si no hay sprites (pruebas, arranque). */
export const foliageMaterial = () => material

const up = new T.Vector3(0, 1, 0), tmp = new T.Vector3(), nor = new T.Vector3()

/**
 * Añade una copa (o un racimo de copa) hecha de tarjetas cruzadas.
 * @param {import('./shapes.js').Batch} f Batch de follaje
 * @param {number} color tinte (blanco = foto tal cual)
 * @param {number[]} c centro del racimo [x, y, z]
 * @param {number[]} r semiejes [rx, ry, rz]
 * @param {'leaf'|'pine'} kind
 * @param {number[]} canopy centro de toda la copa, para las normales
 * @param {() => number} rng
 */
export function canopyCards(f, color, c, r, kind, canopy, rng) {
  const u0 = kind === 'pine' ? .5 : 0
  const col = new T.Color(color)
  const cards = kind === 'pine' ? 3 : 4
  for (let k = 0; k < cards; k++) {
    // Pine tufts lie nearly flat (umbrella crown); broadleaf cards stand.
    const yaw = rng() * Math.PI, tilt = kind === 'pine' ? 1.25 + rng() * .25 : (rng() - .5) * .7
    const ax = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw))
    const ay = new T.Vector3(0, 1, 0).applyAxisAngle(ax, tilt)
    const w = Math.max(r[0], r[2]) * 1.25, h = (kind === 'pine' ? Math.max(r[0], r[2]) : r[1]) * 1.25
    const j = f.pos.length / 3
    const corners = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]
    for (const [sx, sy, u, v] of corners) {
      tmp.set(c[0], c[1], c[2]).addScaledVector(ax, sx * w).addScaledVector(ay, sy * h)
      f.pos.push(tmp.x, tmp.y, tmp.z)
      nor.set(tmp.x - canopy[0], tmp.y - canopy[1], tmp.z - canopy[2]).normalize().lerp(up, .35).normalize()
      f.norm.push(nor.x, nor.y, nor.z)
      const shade = .85 + rng() * .2
      f.rgb.push(col.r * shade, col.g * shade, col.b * shade)
      f.uv.push(u0 + u * .5, v)
    }
    f.indices.push(j, j + 1, j + 2, j, j + 2, j + 3)
  }
}
