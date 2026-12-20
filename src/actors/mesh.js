/**
 * Base de los actores: materiales compartidos, el constructor de mallas
 * por caras (Shapes) con suavizado por ángulo de pliegue y las sombras de
 * contacto.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 */
import * as THREE from 'three'
import { cloth } from '../surfaces.js'

// All shapes use metres, +Z forward. Keep one vertex-coloured mesh per
// character so clothes, face and accessories move together in a single draw.
export const TAU = Math.PI * 2
export const { sin, cos, abs, min, max } = Math
export const ink = 0x182233, white = 0xfff9e9, teal = 0x02b8b2, navy = 0x172d4a
export const fabric = cloth(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0 }))
// Car paint: base coat plus a glossy clear coat that mirrors the sky.
export const paint = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .45, metalness: .15, clearcoat: 1, clearcoatRoughness: .08 })
export const glass = new THREE.MeshPhongMaterial({
  color: 0x8bcbd9, specular: 0xd7fbff, opacity: .31, transparent: true,
  side: THREE.DoubleSide, depthWrite: false
})
glass.forceSinglePass = true
export const shade = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
/** Muestra u oculta las sombras de contacto falsas (sobran con oclusión ambiental real). */
export function setContactShadows(on) { shade.visible = on }
const palette = new Map()
const color = c => {
  if (!palette.has(c)) palette.set(c, new THREE.Color(c))
  return palette.get(c)
}

/**
 * Constructor de mallas por caras. Una sección se ordena en sentido
 * antihorario vista desde el extremo positivo de su eje. Los vértices se
 * duplican por cara y finish() los suaviza con un ángulo de pliegue: las
 * curvas (brazos, cabeza, carrocería) quedan lisas y las aristas, vivas.
 */
export class Shapes {
  /**
   * @param {boolean} [skinned] guarda el hueso de cada vértice (`joint`)
   * @param {number} [crease] ángulo de pliegue en grados
   * @param {number} [detail] 1 normal; 2 dobla lados y secciones de cada
   *   loft (curvas interpoladas): para el detalle cercano de las personas
   */
  constructor(skinned = false, crease = 50, detail = 1) {
    this.crease = Math.cos(crease * Math.PI / 180)
    this.detail = detail
    /** Opcional: color → tipo de superficie (0 tela, 1 piel, 2 pelo, 3 brillo). */
    this.kindOf = null
    this.kinds = []
    this.faceNormals = []
    this.positions = []
    this.colors = []
    this.indices = []
    this.joints = skinned ? [] : null
    this.joint = 0
  }

  face(tint, ...points) {
    const start = this.positions.length / 3
    const { r, g, b } = color(tint)
    // Newell's method: a robust normal for any planar or slightly warped polygon.
    let nx = 0, ny = 0, nz = 0
    for (let i = 0; i < points.length; i++) {
      const a = points[i], c = points[(i + 1) % points.length]
      nx += (a[1] - c[1]) * (a[2] + c[2])
      ny += (a[2] - c[2]) * (a[0] + c[0])
      nz += (a[0] - c[0]) * (a[1] + c[1])
    }
    const len = Math.hypot(nx, ny, nz) || 1
    for (const p of points) this.faceNormals.push(nx / len, ny / len, nz / len)
    for (const p of points) {
      this.positions.push(p[0], p[1], p[2])
      this.colors.push(r, g, b)
      if (this.kindOf) this.kinds.push(this.kindOf(tint))
      if (this.joints) this.joints.push(p[3] ?? this.joint, 0, 0, 0)
    }
    for (let i = 2; i < points.length; i++) this.indices.push(start, start + i - 1, start + i)
  }

  join(tint, rings, caps = true) {
    const surface = (i, j) => typeof tint === 'function' ? tint(i, j) : tint
    if (caps) this.face(surface(0, -1), ...rings[0].slice().reverse())
    for (let i = 1; i < rings.length; i++) {
      const a = rings[i - 1], b = rings[i]
      for (let j = 0; j < a.length; j++) {
        const next = (j + 1) % a.length
        this.face(surface(i - 1, j), a[j], a[next], b[next], b[j])
      }
    }
    if (caps) this.face(surface(rings.length - 2, -1), ...rings.at(-1))
  }

  // Horizontal oval cross sections, measured to the faces at front and back.
  loft(tint, rows, n = 8) {
    const d = this.detail
    if (d > 1 && n > 4 && rows.length > 1) {
      // Refine: d× sides and d sections per interval. Colour callbacks still
      // see the original ring and side indices.
      const fine = refine(rows, d), m = n
      n *= d
      if (typeof tint === 'function') {
        const t = tint
        tint = (i, j) => t(fine.src[Math.max(0, i)], j < 0 ? j : ((Math.round((j + 1) / d - 1) % m) + m) % m)
      }
      rows = fine.rows
    }
    this.join(tint, rows.map(([y, rx, rz, x = 0, z = 0, joint]) =>
      Array.from({ length: n }, (_, j) => {
        const a = (j + .5) * TAU / n
        return [x + sin(a) * rx / (n % 4 ? 1 : cos(Math.PI / n)), y,
          z + cos(a) * rz / cos(Math.PI / n), joint]
      })))
  }

  box(tint, x, y, z, w, h, d) {
    this.loft(tint, [[y - h/2, w/2, d/2, x, z], [y + h/2, w/2, d/2, x, z]], 4)
  }

  rod(tint, start, end, radius, sides = 6, radius2 = radius) {
    if (this.detail > 1 && sides > 4) sides *= this.detail
    const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end)
    const dir = b.clone().sub(a).normalize()
    const u = new THREE.Vector3(abs(dir.y) > .9 ? 1 : 0, abs(dir.y) > .9 ? 0 : 1, 0)
      .cross(dir).normalize()
    const v = dir.clone().cross(u)
    this.join(tint, [a, b].map((p, i) => Array.from({ length: sides }, (_, j) => {
      const angle = j * TAU / sides, r = i ? radius2 : radius
      return p.clone().addScaledVector(u, r * cos(angle)).addScaledVector(v, r * sin(angle)).toArray()
    })))
  }

  finish() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geometry.setIndex(this.indices)
    if (this.joints) {
      geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.joints, 4))
      const weight = new Float32Array(this.joints.length)
      for (let i = 0; i < weight.length; i += 4) weight[i] = 1
      geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4))
    }
    if (this.kindOf) geometry.setAttribute('kind', new THREE.Float32BufferAttribute(this.kinds, 1))
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.smoothNormals(), 3))
    return geometry
  }

  // Average the face normals of coincident vertices whose faces meet at less
  // than the crease angle. Vertices of different joints never merge, so the
  // skin does not tear when the skeleton bends.
  smoothNormals() {
    const P = this.positions, F = this.faceNormals, groups = new Map()
    const count = P.length / 3
    for (let i = 0; i < count; i++) {
      const key = Math.round(P[i*3] * 2e3) + ',' + Math.round(P[i*3+1] * 2e3) + ',' + Math.round(P[i*3+2] * 2e3) +
        (this.joints ? ',' + this.joints[i*4] : '')
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(i)
    }
    const out = new Float32Array(P.length)
    for (const list of groups.values()) {
      for (const i of list) {
        let x = 0, y = 0, z = 0
        for (const j of list) {
          if (F[i*3]*F[j*3] + F[i*3+1]*F[j*3+1] + F[i*3+2]*F[j*3+2] < this.crease) continue
          x += F[j*3]; y += F[j*3+1]; z += F[j*3+2]
        }
        const len = Math.hypot(x, y, z) || 1
        out[i*3] = x / len; out[i*3+1] = y / len; out[i*3+2] = z / len
      }
    }
    return out
  }
}

/**
 * Subdivide las secciones de un loft: radios con Catmull-Rom (con un
 * sobrepaso limitado, para redondear sin abombar) y alturas y centros
 * lineales. Devuelve las filas nuevas y, por intervalo, el intervalo original.
 */
function refine(rows, d) {
  const out = [], src = []
  const get = k => rows[Math.max(0, Math.min(rows.length - 1, k))]
  for (let k = 0; k < rows.length - 1; k++) {
    const a = rows[k], b = rows[k + 1], p = get(k - 1), q = get(k + 2)
    for (let s = 0; s < d; s++) {
      const t = s / d, row = []
      for (let f = 0; f < 5; f++) {
        const A = a[f] ?? 0, B = b[f] ?? 0
        if (f === 1 || f === 2) {
          const P = p[f] ?? 0, Q = q[f] ?? 0
          const c = .5 * (2 * A + (B - P) * t + (2 * P - 5 * A + 4 * B - Q) * t * t + (3 * A - P - 3 * B + Q) * t ** 3)
          const lo = Math.min(A, B), hi = Math.max(A, B)
          row.push(Math.min(hi + .08 * hi, Math.max(lo - .04 * hi, c)))
        } else row.push(A + (B - A) * t)
      }
      row.push(t < .5 ? a[5] : b[5])
      out.push(row)
      src.push(k)
    }
  }
  out.push(rows.at(-1))
  src.push(rows.length - 2)
  return { rows: out, src }
}

function contact(rx, rz, exponent, alpha) {
  const pos = [], rgba = [], indices = []
  const curve = x => Math.sign(x) * abs(x) ** exponent
  const n = 24
  for (const [radius, opacity] of [[.001, alpha], [.55, alpha * .8], [.8, alpha * .4], [1, 0]]) {
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n
      pos.push(rx * radius * curve(sin(a)), .018, rz * radius * curve(cos(a)))
      rgba.push(.035, .022, .05, opacity)
      const j = pos.length / 3 - 1, k = i === n - 1 ? j - i : j + 1
      if (j >= n) indices.push(j - n, j, k, j - n, k, k - n)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4))
  geo.setIndex(indices)
  return geo
}

export const footShadow = contact(.47, .33, 1, .32)
export const carShadow = contact(1.19, 2.45, .55, .52)