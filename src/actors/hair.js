/**
 * Pelo de mechones: tarjetas transparentes con una textura de cabello
 * procedural (dibujada aquí sobre un canvas, CC0, sin archivos externos),
 * pegadas al casco de pelo de head.js y unidas al hueso del cuello.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 * - Solo para el detalle cercano (person.js activa la malla con el LOD).
 * - El casco base (head.js) sigue debajo: las tarjetas rompen la silueta y
 *   dan mechones, flequillo y puntas; no deben dejar ver el cuero cabelludo.
 * - Comparte el esqueleto de la persona (bind con su bindMatrix).
 */
import * as THREE from 'three'
import { random } from '../shapes.js'
import { SCALP, HEAD_SCALE, HEAD_PIVOT } from './head.js'

let texture = null
/** Textura de cabello: miles de hebras finas con puntas de distinta longitud. */
function hairTexture() {
  if (texture || typeof document === 'undefined') return texture
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 512
  const g = c.getContext('2d')
  const rng = random(31)
  for (let i = 0; i < 1400; i++) {
    const x = rng() * 256, len = 512 * (.55 + rng() * .45), bend = (rng() - .5) * 26
    const l = 120 + rng() * 135 | 0
    g.strokeStyle = `rgba(${l},${l},${l},${.55 + rng() * .45})`
    g.lineWidth = .7 + rng() * 1.3
    g.beginPath()
    g.moveTo(x, -4)
    g.quadraticCurveTo(x + bend, len * .5, x + bend * 1.6, len)
    g.stroke()
  }
  texture = new THREE.CanvasTexture(c)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

let material = null
/** Material de los mechones (recorte por alfa, doble cara). */
export function hairMaterial() {
  material ??= new THREE.MeshStandardMaterial({
    map: hairTexture(), vertexColors: true, alphaTest: .45, alphaToCoverage: true,
    side: THREE.DoubleSide, roughness: .62, metalness: 0, envMapIntensity: .5,
  })
  return material
}

// Strands rest on the close-up scalp of head.js.
const SHELL = SCALP
function shell(y, a, out) {
  let k = 0
  while (k < SHELL.length - 2 && SHELL[k + 1][0] < y) k++
  const A = SHELL[k], B = SHELL[k + 1], t = Math.min(1, Math.max(0, (y - A[0]) / (B[0] - A[0])))
  const f = i => A[i] + (B[i] - A[i]) * t
  return out.set(f(3) + Math.sin(a) * f(1), y, f(4) + Math.cos(a) * f(2))
}

/**
 * Geometría de mechones para una persona.
 * @param {number} id semilla
 * @param {number} hair color del pelo
 * @param {boolean} longHair melena
 * @param {number} joint índice del hueso de la cabeza
 */
export function hairCards(id, hair, longHair, joint) {
  const rng = random(900 + id)
  const pos = [], nor = [], uv = [], col = [], idx = []
  const base = new THREE.Color(hair), c = new THREE.Color(), p = new THREE.Vector3(), q = new THREE.Vector3()
  const centre = new THREE.Vector3(0, 1.66, 0)
  const cards = longHair ? 34 : 28
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < cards; i++) {
      const a = (i + rng() * .6 + layer * .5) / cards * Math.PI * 2
      const front = Math.max(0, Math.cos(a))           // 1 at the forehead
      const back = Math.max(0, -Math.cos(a))
      // Hairline: fringe over the forehead, above the ears, down the nape.
      let bottom = 1.69 + front * .02 - back * .13 - (1 - front - back) * .02 + (rng() - .5) * .02
      // Long hair falls to the shoulders at the back and sides, framing the face.
      // Short styles: 0 fringe, 1 cropped and tousled, 2 swept to one side.
      const style = longHair ? 0 : id % 3
      if (style === 1) bottom += .045 * front + .03 * (1 - back)
      if (style === 2) bottom += .03 * front
      if (longHair) bottom -= back * .2 + (1 - front) * .12 + (1 - front) ** 3 * .04
      const top = 1.795 - layer * .03, width = .055 + rng() * .025
      const u0 = Math.floor(rng() * 4) / 4, segs = 4, j0 = pos.length / 3
      // The strand texture averages ~.73: compensate so cards match the scalp.
      c.copy(base).multiplyScalar((.9 + rng() * .3 + layer * .1) / .73)
      for (let s = 0; s <= segs; s++) {
        const t = s / segs, y = top + (bottom - top) * t
        for (const side of [-1, 1]) {
          const aa = a + side * width / .11 / 2 + (style === 2 ? t * t * .5 * front : 0)
          shell(Math.max(1.555, y), aa, p)
          // All cards start at the crown whorl so the top has no gap.
          if (s === 0) p.set(Math.sin(a) * .006, 1.797, .01 + Math.cos(a) * .006)
          if (y < 1.555) p.y = y, p.z -= (1.555 - y) * .15
          // Lift off the shell, more at the tips so they flick outwards.
          q.copy(p).sub(centre).setY(0).normalize()
          p.addScaledVector(q, .006 + layer * .006 + t * t * (style === 1 ? .03 : .012))
          if (front > .6) p.y += (1 - t) * .004
          pos.push(p.x, p.y, p.z)
          // Light the strands like the scalp under them: radial head normal.
          q.copy(p).sub(centre).normalize()
          nor.push(q.x, q.y, q.z)
          uv.push(u0 + (side < 0 ? 0 : .25), 1 - t)
          col.push(c.r, c.g, c.b)
        }
      }
      for (let s = 0; s < segs; s++) {
        const k = j0 + s * 2
        idx.push(k, k + 1, k + 3, k, k + 3, k + 2)
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  // Same scale as the head they sit on.
  for (let i = 0; i < pos.length; i++) pos[i] = HEAD_PIVOT[i % 3] + (pos[i] - HEAD_PIVOT[i % 3]) * HEAD_SCALE
  const n = pos.length / 3
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4).map((_, i) => i % 4 ? 0 : joint), 4))
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, i) => i % 4 ? 0 : 1), 4))
  geo.setIndex(idx)
  return geo
}
