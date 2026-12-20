/**
 * Personajes y coches procedurales: geometría, esqueleto y animación.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Las
 * animaciones reciben velocidades y aceleraciones de physics.js; aquí nunca
 * se mueve la posición del actor en el mundo.
 */
import * as THREE from 'three'
import { cloth } from './surfaces.js'

// All shapes use metres, +Z forward. Keep one vertex-coloured mesh per
// character so clothes, face and accessories move together in a single draw.
const TAU = Math.PI * 2
const { sin, cos, abs, min, max } = Math
const ink = 0x182233, white = 0xfff9e9, teal = 0x02b8b2, navy = 0x172d4a
const fabric = cloth(new THREE.MeshLambertMaterial({ vertexColors: true }))
const paint = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x50545c, shininess: 42 })
const glass = new THREE.MeshPhongMaterial({
  color: 0x8bcbd9, specular: 0xd7fbff, opacity: .31, transparent: true,
  side: THREE.DoubleSide, depthWrite: false
})
glass.forceSinglePass = true
const shade = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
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
class Shapes {
  constructor(skinned = false, crease = 50) {
    this.crease = Math.cos(crease * Math.PI / 180)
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

const footShadow = contact(.47, .33, 1, .32)
const carShadow = contact(1.19, 2.45, .55, .52)
const people = new Map()
const skinTones = [0xc98155, 0xd89562, 0x8a4c35, 0xeeaf7b, 0xac6848, 0x6b3b2b, 0xe9a579]
const hairTones = [0x2a1c20, 0x673a2b, 0x261d1e, 0xd68d43, 0x322128, 0xae562c, 0x48322d]
const outfits = [
  [teal, navy], [0xffcb45, 0x28455a], [white, 0xd64d41], [0xfe6048, navy],
  [0x116c78, 0xffac41], [0x9d81df, 0x262843], [0xec8554, 0x2e5daf],
  [0x347bd6, 0xffce70], [0xe8edcd, 0x21736f], [0xff7282, 0x80324a]
]

function head(g, id, skin, hair, longHair) {
  const shades = id % 4 === 2 || id % 7 === 5
  const cap = id % 6 === 4
  g.loft(skin, [
    [1.53, .048, .052, 0, .051], [1.564, .078, .086, 0, .025],
    [1.625, .095, .102, 0, .018], [1.712, .093, .099, 0, .011], [1.755, .066, .078]
  ])
  g.loft(skin, [[1.608, .017, .014, 0, .122], [1.654, .009, .008, 0, .113]], 5)
  for (const s of [-1, 1]) {
    g.box(skin, s * .097, 1.613, .008, .028, .05, .033)
    if (shades) {
      g.box(ink, s * .044, 1.644, .121, .08, .045, .013)
      g.box(ink, s * .092, 1.653, .065, .012, .012, .108)
    } else {
      g.box(ink, s * .036, 1.638, .119, .014, .017, .01)
      g.rod(hair, [s * .018, 1.656, .121], [s * .06, 1.661, .105], .005, 4)
    }
  }
  if (shades) g.box(ink, 0, 1.65, .121, .023, .01, .013)
  g.box(0x814333, 0, 1.58, .115, .044, .006, .006)
  // Nape and crown with an asymmetric swept fringe.
  g.loft(hair, [
    [1.55, .068, .046, 0, -.047], [1.615, .103, .066, 0, -.045],
    [1.685, .112, .094, 0, -.018], [1.747, .105, .11],
    [1.787, .075, .084, -.009, .018], [1.797, .045, .04, -.019, .025]
  ], 10)
  if (cap) {
    g.loft(white, [[1.686, .119, .124], [1.755, .121, .132], [1.811, .083, .096]], 10)
    g.box(navy, 0, 1.691, .14, .18, .012, .123)
  } else {
    g.loft(hair, [
      [1.666, .076, .042, -.017, .071], [1.71, .105, .071, 0, .058],
      [1.79, .085, .065, -.013, .043], [1.818, .045, .045, -.045, .055]
    ], 7)
  }
  if (longHair) {
    for (const s of [-1, 1]) g.loft(hair, [
      [1.482, .01, .016, s*.104, -.006], [1.596, .022, .044, s*.098, .011],
      [1.702, .019, .064, s*.083, .022]
    ], 6)
    g.loft(hair, [
      [1.386, .042, .039, -.015, -.15], [1.456, .068, .057, 0, -.158],
      [1.581, .052, .048, 0, -.148], [1.684, .054, .052, 0, -.1]
    ])
    g.rod(0xeb5844, [0, 1.618, -.123], [0, 1.638, -.115], .06)
  }
}

// swim: bare chest for broad builds, a one-piece swimsuit for slim ones.
function torso(g, id, skin, slim, shirt, shorts, swim = false) {
  if (swim) shirt = slim ? shorts : skin
  const shoulder = slim ? .17 : .208, waist = slim ? .136 : .154
  const tank = id % 5 !== 2
  const rib = swim && !slim ? skin : id === 0 ? 0x08777e : shorts
  const contrast = shirt === white ? navy : white
  g.loft(skin, [[1.43, .079, .066], [1.583, .059, .055]])
  g.loft((i, j) => {
    if (i === 0) return rib
    if (tank && (j === 1 || j === 5)) return i < 4 ? rib : contrast
    if (id > 3 && id % 4 === 3 && (i === 2 || i === 4)) return white
    if (id > 3 && id % 4 === 0 && i < 3) return shorts
    return shirt
  }, [
    [.953, waist + .025, .121], [.974, waist + .024, .121],
    [1.056, waist, .101], [1.164, waist + .008, .107],
    [1.327, shoulder, .136], [1.427, shoulder, .111], [1.466, shoulder * .84, .09],
    [1.493, .089, .079]
  ])
  if (!swim) g.loft(contrast, [[1.478, .125, .087], [1.499, .086, .079]])
  if (!swim && (id === 0 || id === 3)) {
    // Surface-conforming print, with the back correctly oriented from behind.
    for (const d of [-1, 1]) {
      const print = (x, y) => [d * x, y, d * (.139 - (y > 1.327 ?
        (y - 1.327) * .25 : (1.327 - y) * .178))]
      if (id === 0) {
        g.face(white, print(-.076, 1.326), print(.074, 1.326), print(.074, 1.371), print(-.076, 1.371))
        g.face(white, print(-.052, 1.165), print(-.001, 1.165), print(.074, 1.326), print(.024, 1.326))
      } else {
        g.face(white, print(-.024, 1.165), print(.024, 1.165), print(.024, 1.327), print(-.024, 1.327))
        g.face(white, print(-.065, 1.326), print(.024, 1.326), print(.024, 1.371), print(-.065, 1.354))
      }
      g.face(0xffc64a, print(-.045, 1.395), print(.045, 1.395), print(.045, 1.409), print(-.045, 1.409))
    }
  }
}

function buildPerson(id, slim, armX, hipX, swim = false) {
  const g = new Shapes(true)
  const skin = skinTones[id % skinTones.length], hair = hairTones[(id * 3) % hairTones.length]
  const [shirt, shorts] = outfits[id % outfits.length]
  g.joint = 0
  g.loft(shorts, [[.822, hipX + .076, .116], [.903, hipX + .093, .128], [.988, .162, .108]])
  g.joint = 1
  torso(g, id, skin, slim, shirt, shorts, swim)
  g.joint = 2
  head(g, id, skin, hair, slim && id % 3 !== 2)
  for (const s of [-1, 1]) {
    const thigh = s === -1 ? 3 : 8
    const calf = thigh + 1, foot = thigh + 2, arm = thigh + 3, elbow = thigh + 4
    const x = s * hipX, ax = s * armX
    const hem = slim ? .732 : .628
    g.joint = thigh
    g.loft((i) => i === 1 ? white : shorts, [
      [hem, .092, .106, x], [hem + .017, .092, .106, x], [hem + .028, .093, .108, x],
      [.81, .105, .126, x], [.909, .093, .123, x]
    ])
    g.loft(skin, [
      [.077, .035, .035, x, 0, foot], [.149, .034, .04, x, 0, calf],
      [.34, .058, .07, x, -.015, calf], [.42, .057, .059, x, -.006, calf],
      [.498, .051, .059, x, .005, calf], [.538, .056, .064, x, .005],
      [.65, .073, .082, x], [.785, .083, .098, x]
    ])
    g.joint = foot
    g.loft(i => i === 0 ? 0xced1ca : white, [
      [.008, .055, .132, x, .063], [.037, .059, .139, x, .063],
      [.081, .06, .137, x, .061], [.12, .051, .092, x, .018], [.134, .048, .064, x]
    ])
    g.box(navy, x, .087, -.065, .065, .045, .022)
    g.rod(shirt, [x + s*.056, .054, -.018], [x + s*.062, .08, .068], .011, 4)
    if (id === 0) {
      g.loft(i => i === 1 ? teal : white, [
        [.118, .042, .049, x], [.155, .041, .047, x],
        [.164, .041, .047, x], [.172, .041, .047, x]
      ])
    }
    g.joint = arm
    const r = slim ? .052 : .066
    g.loft(i => (id % 5 === 2 && i >= 6) ? shirt : skin, [
      [.803, .024, .026, ax, .005, elbow], [.864, .033, .045, ax, .006, elbow],
      [.916, .029, .034, ax, 0, elbow], [1.058, r*.8, r*.83, ax, 0, elbow],
      [1.118, r*.76, r*.76, ax, 0, elbow], [1.166, r*.74, r*.74, ax],
      [1.289, r, r*1.04, ax], [1.392, r*1.12, r*1.18, ax],
      [1.446, r*.93, r*.95, ax], [1.466, r*.52, r*.62, ax - .012*s]
    ])
    g.joint = elbow
    g.rod(skin, [ax, .89, .031], [ax - s*.018, .843, .047], .015)
    if (s === 1 && id % 3 === 0) {
      g.rod(ink, [ax, .922, 0], [ax, .952, 0], .04, 8)
      g.box(navy, ax + .036, .937, 0, .009, .039, .035)
    }
  }
  return g.finish()
}

function makeRig(mesh, armX, hipX) {
  const joints = []
  function bone(parent, x, y) {
    const joint = new THREE.Bone()
    joints.push(joint)
    parent.add(joint)
    joint.position.set(x, y, 0)
    return joint
  }
  const hips = bone(mesh, 0, .913)
  const back = bone(hips, 0, .068)
  const neck = bone(back, 0, .549)
  const limbs = [-1, 1].map(s => {
    const thigh = bone(hips, hipX*s, 0), knee = bone(thigh, 0, -.4), foot = bone(knee, 0, -.4)
    const arm = bone(back, armX*s, .423), elbow = bone(arm, 0, -.263)
    return { s, thigh, knee, foot, arm, elbow }
  })
  mesh.bind(new THREE.Skeleton(joints))
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.26)
  return { hips, back, neck, limbs }
}

/**
 * Crea una persona con esqueleto animado. Las semillas 0-3 son fijas
 * (0 = jugador, 3 = rival); el resto varía ropa, piel y pelo.
 * @param {number} [seed]
 * @param {{swim?:boolean}} [options] swim: ropa de baño
 */
export function createPerson(seed = 0, { swim = false } = {}) {
  const n = Math.abs(seed | 0)
  const id = n < 4 ? n : 4 + (n - 4) % 24
  const slim = id % 4 === 1 || id % 4 === 2
  const armX = slim ? .18 : .221, hipX = slim ? .104 : .098
  const key = id + (swim ? 's' : '')
  if (!people.has(key)) people.set(key, buildPerson(id, slim, armX, hipX, swim))
  const actor = new THREE.Group()
  const mesh = new THREE.SkinnedMesh(people.get(key), fabric)
  const shadow = new THREE.Mesh(footShadow, shade)
  const { hips, back, neck, limbs } = makeRig(mesh, armX, hipX)
  if (id !== 0 && id !== 3) mesh.scale.setScalar((slim ? .9 : .96) + (id * 11 % 10) * .009)
  mesh.castShadow = mesh.receiveShadow = true
  actor.add(shadow, mesh)

  let lastTime, lastAction, motion = 0, phase = (seed * .618) % 1, hitTime = 0
  let lean = 0, bank = 0, squash = 0
  /**
   * Anima el esqueleto. La posición y la altura del salto las pone el
   * controlador del mundo; aquí solo se mueve el cuerpo.
   * @param {number} time reloj del juego, s
   * @param {number} speed velocidad horizontal, m/s
   * @param {'idle'|'walk'|'run'|'jump'|'hit'|'serve'|'sit'|'cheer'} action
   * @param {{accel?:number, turn?:number, landed?:number}} [body] aceleración
   *   longitudinal (m/s²), velocidad de giro (rad/s) e impacto al aterrizar (m/s)
   */
  actor.userData.animate = (time, speed = 0, action = 'idle', body = {}) => {
    const dt = lastTime === undefined ? 1/60 : max(0, min(time - lastTime, .1))
    lastTime = time
    const ease = 1 - Math.exp(-dt * 9)
    lean += (THREE.MathUtils.clamp((body.accel || 0) * .012, -.14, .16) - lean) * ease
    bank += (THREE.MathUtils.clamp(-(body.turn || 0) * speed * .011, -.17, .17) - bank) * ease
    if (body.landed) squash = min(1, squash + body.landed / 5)
    squash *= Math.exp(-dt * 7.5)
    const v = abs(speed)
    const running = action === 'run' ? 1 : THREE.MathUtils.smoothstep(v, 2, 4.5)
    const air = action === 'jump', hit = action === 'hit', cheer = action === 'cheer', sit = action === 'sit'
    const serve = action === 'serve'
    if (hit && lastAction !== 'hit') hitTime = time
    lastAction = action
    const strike = min(1, (time - hitTime) / .32)
    const drive = min(v * 1.6, 1)
    motion += (drive - motion) * (1 - Math.exp(-dt * 16))
    const stance = .56 - .18 * running
    const length = .61 + running * .19
    phase = (phase + dt * min(2.24, max(.8, v * stance / length))) % 1
    const cycle = TAU * (phase + (.5 - stance) / 2)
    const swing = cos(cycle), breath = sin(time * 2.7 + seed * 23)
    const idle = (1 - motion) * (hit || air || sit || cheer || serve ? 0 : 1)
    // Lowering the hips on landing makes the leg solver bend the knees.
    hips.position.y = sit ? .523 : .907 - motion * (.012 + .051 * swing ** 2) + idle * breath * .004 - squash * .1
    hips.position.x = sit ? 0 : -.029 * sin(cycle) * motion + breath * .008 * idle
    back.rotation.set(.015 + motion * (.09 + .17 * running) - (air ? .13 : 0) + lean + squash * .18,
      -.19 * motion * swing, .026 * motion * sin(cycle) + idle * .012 * breath + bank)
    neck.rotation.set(-back.rotation.x * .8 + idle * .03 * breath,
      -back.rotation.y * .72 + idle * .14 * sin(time * 1.05 + seed), 0)

    for (const { s, thigh, knee, foot, arm, elbow } of limbs) {
      // The supporting foot moves backwards at walking speed. Solve the knee
      // angle from the ankle target so only the recovery step lifts the foot.
      const p = (phase + (s === 1 ? .5 : 0)) % 1
      const t = max(0, (p - stance) / (1 - stance))
      const lift = sin(Math.PI * t) * (1 + .44 * cos(Math.PI * t))
      const z = motion * length * .5 * (t > 0 ? -cos(Math.PI * t) - .31 * sin(TAU*t) : 1 - 2*p/stance)
      const dy = hips.position.y - .113 - motion * lift * (.133 + .18 * running)
      let bend = 2 * Math.acos(min(1, Math.hypot(dy, z) / .8))
      let leg = -Math.atan2(z, dy) - bend / 2
      let ankle = motion * lift * (.53 + .46 * running) - leg - bend
      let reach = .22 + motion * (.58 + .28 * running) * (s < 0 ? swing : -swing)
      let flex = -.33 - motion * (.37 + .66 * running)
      let spread = .111 + idle * .018 * breath
      if (air || hit) {
        leg = s === 1 ? -.82 : -.21
        bend = s === 1 ? .98 : 1.03
        ankle = .27
        reach = -2.37
        flex = -.41
        spread = .28
        if (hit) {
          reach = s === -1 ? -2.96 + 1.74 * strike : -1.02 + strike
          flex = s === -1 ? -.44 + .34 * strike : -.73
          spread = .042
        }
      } else if (serve) {
        reach = -.36
        flex = -1.54
        spread = 0
      } else if (sit) {
        leg = -1.54
        bend = 1.42
        ankle = .08
        reach = -.54
        flex = -.98
        spread = .035
      } else if (cheer) {
        reach = -2.48 + .27 * sin(time * 13 + s)
        spread = .54
        flex = -.44
      }
      thigh.rotation.set(leg, 0, s * (.036 + .041 * idle))
      knee.rotation.x = bend
      foot.rotation.x = ankle
      arm.rotation.set(reach, 0, s * spread)
      elbow.rotation.set(flex, 0, serve ? -s*.19 : 0)
    }
    // Jump height is applied by the world controller, not by the skeleton.
    shadow.visible = !air && !(hit && actor.position.y > .18)
  }
  actor.userData.animate(0)
  return actor
}

const chrome = 0xcad3d4, rubber = 0x18202b, leather = 0xc57743
const carColors = [0xf04634, 0x1a838b, 0xf2eee3, 0x264f7b, 0xffae2b, 0x437066, 0x93bdcf, 0x762a41]
const bodyCache = new Map(), driverCache = new Map()
let wheelGeometry, windscreenGeometry

function makeWheel() {
  const g = new Shapes()
  const profile = [
    [-.105, .281], [-.08, .325], [.079, .325], [.105, .291],
    [.11, .219], [.113, .202], [.102, .185]
  ]
  g.join(i => [rubber, 0x22262e, 0x2a2e36, rubber, chrome, 0x808990][i],
    profile.map(([x, r]) => Array.from({ length: 20 }, (_, j) =>
      [x, r * cos(j * TAU / 20), r * sin(j * TAU / 20)])))
  g.rod(0x30333a, [.1, 0, 0], [.104, 0, 0], .185, 20)
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8
    const point = (r, off) => [.114, r * cos(a + off), r * sin(a + off)]
    g.face(chrome, point(.04, -.32), point(.19, -.11), point(.19, .11), point(.04, .32))
  }
  g.rod(chrome, [.11, 0, 0], [.123, 0, 0], .068, 12, .056)
  g.rod(ink, [.123, 0, 0], [.126, 0, 0], .036, 8)
  return g.finish()
}

function makeDriver(id) {
  const g = new Shapes(), skin = skinTones[id % skinTones.length]
  torso(g, id, skin, false, ...outfits[id % outfits.length])
  head(g, id, skin, hairTones[id % hairTones.length], id % 3 === 1)
  for (const s of [-1, 1]) {
    const elbow = [s * .235, 1.21, .22], hand = [s * .133, 1.32, .479]
    g.rod(skin, [s * .193, 1.426, -.028], elbow, .079, 8, .055)
    g.rod(skin, elbow, hand, .061, 8, .04)
    g.rod(skin, hand, [s * .13, 1.375, .496], .05, 8)
  }
  return g.finish().translate(.356, -.526, -.25)
}

function makeWindscreen() {
  const g = new Shapes()
  g.face(0xffffff, [-.737, .824, .656], [.737, .824, .656],
    [.668, 1.34, .295], [-.668, 1.34, .295])
  return g.finish()
}

function cabin(g, tint) {
  g.box(rubber, 0, .4, -.16, 1.46, .22, 1.62)
  g.box(ink, 0, .669, -.915, 1.471, .288, .19)
  g.box(ink, 0, .672, .54, 1.46, .293, .304)
  g.box(0x874329, 0, .729, .383, 1.344, .096, .022)
  g.box(ink, 0, .56, -.09, .18, .16, 1.24)
  g.rod(chrome, [0, .632, .15], [0, .742, .112], .014)
  g.box(rubber, 0, .75, .108, .05, .05, .05)

  for (const s of [-1, 1]) {
    const x = .356 * s
    // Seats and separate stitched headrests.
    g.loft(leather, [[.483, .274, .276, x, -.201], [.6, .278, .266, x, -.19],
      [.643, .246, .22, x, -.18]])
    g.loft(leather, [[.55, .272, .123, x, -.442], [.85, .265, .111, x, -.505],
      [.977, .211, .096, x, -.53]])
    for (let i = 0; i < 4; i++) {
      g.box(0xe19a62, x, .682 + i*.073, -.341 - i*.014, .372, .058, .017)
    }
    for (const dx of [-.079, .079]) g.rod(chrome, [x+dx, .94, -.54], [x+dx, 1.062, -.54], .012)
    g.loft(0xb76638, [[1.004, .142, .074, x, -.54], [1.124, .161, .077, x, -.54],
      [1.165, .132, .055, x, -.54]])

    // Door cards, mirrors and windscreen pillars.
    g.box(0x8e4d32, .706*s, .624, -.07, .047, .3, 1.521)
    g.box(ink, .701*s, .781, -.07, .062, .046, 1.521)
    g.rod(chrome, [.737*s, .824, .656], [.668*s, 1.34, .295], .028)
    g.rod(chrome, [.814*s, .794, .511], [.943*s, .896, .477], .021)
    g.rod(tint, [.964*s, .911, .434], [.964*s, .911, .507], .086, 10, .061)
    g.rod(chrome, [.964*s, .911, .427], [.964*s, .911, .438], .072, 10)
    g.box(chrome, .909*s, .67, -.59, .021, .036, .165)
    g.rod(chrome, [.704*s, .815, -.848], [.731*s, .826, .656], .013)
  }
  g.rod(chrome, [-.668, 1.34, .295], [.668, 1.34, .295], .025)
  g.rod(rubber, [-.737, .824, .656], [.737, .824, .656], .025)
  g.box(ink, 0, 1.278, .283, .217, .069, .05)
  // Retracted roof.
  g.loft(ink, [[.777, .72, .192, 0, -.989], [.875, .686, .142, 0, -.971],
    [.898, .62, .096, 0, -.962]])
  for (const x of [.214, .364, .514]) {
    g.rod(chrome, [x, .758, .36], [x, .758, .379], .065, 10)
    g.rod(ink, [x, .758, .354], [x, .758, .361], .052, 10)
  }
  const rim = i => [.356 + .163*cos(TAU*i/16), .806 + .155*sin(TAU*i/16), .237 + .046*sin(TAU*i/16)]
  for (let i = 0; i < 16; i++) g.rod(rubber, rim(i), rim(i + 1), .016, 5)
  for (const i of [0, 8, 12]) g.rod(chrome, [.356, .806, .237], rim(i), .016)
  g.rod(rubber, [.356, .809, .209], [.356, .739, .432], .042)
}

function makeBody(tint) {
  const g = new Shapes()
  // Transverse profiles of the rear deck and bonnet.
  const deck = rows => g.join(tint, rows.map(([z, w, h]) => [
    [-w+.06, .192, z], [w-.06, .192, z], [w, .272, z], [w, h-.03, z],
    [w-.106, h, z], [-w+.106, h, z], [-w, h-.03, z], [-w, .272, z]
  ]))
  deck([[-2.116, .708, .688], [-2.006, .762, .78], [-1.627, .76, .815], [-.839, .74, .819]])
  deck([[.612, .74, .824], [1.41, .773, .748], [1.977, .763, .658], [2.11, .681, .621]])
  g.box(tint, 0, .309, -.081, 1.454, .224, 1.522)
  // The cut-outs under the wings follow circular wheel arches.
  const wing = [[-2.116, .723, .682, .268], [-2, .834, .746, .211]]
  for (const axle of [-1.312, 1.312]) {
    wing.push([axle - .381, .886, .788, .186])
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * i / 8
      wing.push([axle - .381*cos(a), .899 + .017*sin(a), .79 + .044*sin(a), .325 + .381*sin(a)])
    }
    wing.push([axle + .381, .886, .788, .186])
  }
  wing.push([1.972, .856, .727, .214], [2.11, .768, .674, .281])
  for (const s of [-1, 1]) {
    const profiles = wing.map(([z, w, h, bottom]) => {
      const section = [[.694, bottom], [w-.046, bottom], [w, bottom+.039],
        [w, h-.094], [w-.024, h-.038], [w-.103, h], [.694, h]]
      if (s < 0) section.reverse()
      return section.map(([x, y]) => [s*x, y, z])
    })
    g.join(tint, profiles)
    g.rod(chrome, [s*.891, .257, -.88], [s*.891, .257, .88], .021)
    g.rod(chrome, [s*.892, .693, -.91], [s*.892, .693, .91], .01)
    g.box(ink, s*.886, .496, -.823, .008, .444, .012)
    // Paired recessed lamps and indicators.
    const x = .585*s
    g.rod(rubber, [x, .529, 2.084], [x, .529, 2.13], .136, 16)
    g.rod(chrome, [x, .529, 2.128], [x, .529, 2.148], .122, 16)
    g.rod(0xfff2c3, [x, .529, 2.146], [x, .529, 2.158], .098, 16, .081)
    g.box(0xff9827, s*.619, .274, 2.116, .144, .05, .02)
    g.box(ink, s*.555, .527, -2.119, .337, .151, .029)
    g.box(0xbb1724, s*.509, .53, -2.14, .209, .108, .026)
    g.box(0xff6929, s*.66, .53, -2.143, .075, .108, .027)
    g.box(0xff3146, s*.509, .534, -2.154, .19, .031, .005)
    g.rod(chrome, [s*.524, .178, -2.147], [s*.524, .178, -1.942], .057, 10)
    g.rod(rubber, [s*.524, .178, -2.152], [s*.524, .178, -2.146], .044, 10)
    g.box(chrome, 0, .343, 2.117*s, 1.589, .074, .089)
    g.box(rubber, 0, .349, 2.161*s, 1.503, .024, .012)
  }
  g.box(chrome, 0, .497, 2.12, .841, .178, .035)
  g.box(ink, 0, .497, 2.139, .793, .151, .017)
  for (let i = -1; i <= 1; i++) g.box(0x808b90, 0, .497 + .041*i, 2.15, .742, .011, .008)
  g.rod(chrome, [0, .5, 2.149], [0, .5, 2.162], .077, 8)
  g.rod(tint, [0, .5, 2.16], [0, .5, 2.165], .053, 8)
  g.box(0x8d9599, 0, .638, -2.124, .421, .029, .026)
  // Small geometric "CAT 07" registration plate.
  g.box(white, 0, .493, -2.128, .458, .115, .018)
  g.box(0x2a59a1, .201, .493, -2.14, .05, .115, .01)
  const letters = ['111100100100111','010101111101101','111010010010010','111101101101111','111001010010010']
  letters.forEach((char, n) => {
    for (let i = 0; i < char.length; i++) if (char[i] === '1') {
      g.box(ink, .149 - n*.064 - (n > 2 ? .026 : 0) - (i%3)*.016, .525 - Math.floor(i/3)*.016,
        -2.14, .016, .016, .007)
    }
  })
  cabin(g, tint)
  return g.finish()
}

/** Crea un descapotable; la semilla 0 es el coche del jugador. */
export function createCar(seed = 0) {
  const car = new THREE.Group()
  const id = seed === 0 ? 0 : 4 + Math.abs(seed | 0) % carColors.length
  const tint = carColors[Math.abs(seed | 0) % carColors.length]
  if (!bodyCache.has(tint)) bodyCache.set(tint, makeBody(tint))
  if (!driverCache.has(id)) driverCache.set(id, makeDriver(id))
  const body = new THREE.Mesh(bodyCache.get(tint), paint)
  const windows = new THREE.Mesh(windscreenGeometry ??= makeWindscreen(), glass)
  const driver = new THREE.Mesh(driverCache.get(id), fabric)
  const wheels = new THREE.InstancedMesh(wheelGeometry ??= makeWheel(), paint, 4)
  for (const mesh of [body, driver, wheels]) mesh.castShadow = mesh.receiveShadow = true
  driver.visible = false
  // The sprung chassis pitches under braking and rolls in corners; the
  // wheels and the contact shadow stay on the road.
  const chassis = new THREE.Group()
  chassis.add(body, windows, driver)
  car.add(new THREE.Mesh(carShadow, shade), chassis, wheels)
  car.userData.driver = driver
  const transform = new THREE.Object3D()
  let prevTime, prevSteer, turn = 0, pitch = 0, roll = 0
  /**
   * @param {number} time reloj del juego, s
   * @param {number} speed velocidad longitudinal, m/s
   * @param {number} steer volante -1..1
   * @param {{accel?:number, lateral?:number}} [load] aceleraciones, m/s²
   */
  car.userData.animate = (time, speed = 0, steer = 0, load = {}) => {
    const dt = prevTime === undefined ? 0 : THREE.MathUtils.clamp(time - prevTime, 0, .1)
    prevTime = time
    const k = 1 - Math.exp(-dt * 7)
    pitch += (THREE.MathUtils.clamp((load.accel || 0) * .0065, -.07, .05) - pitch) * k
    roll += (THREE.MathUtils.clamp(-(load.lateral || 0) * .0075, -.06, .06) - roll) * k
    chassis.rotation.set(pitch, 0, roll)
    if (!speed && steer === prevSteer) return
    turn = (turn + dt * speed / .325) % TAU
    prevSteer = steer
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? 1 : -1
      transform.position.set(.791 * side, .325, i < 2 ? 1.312 : -1.312)
      transform.rotation.set(side * turn, (side < 0 ? Math.PI : 0) + (i < 2 ? .43 * steer : 0), 0, 'YXZ')
      transform.updateMatrix()
      wheels.setMatrixAt(i, transform.matrix)
    }
    wheels.instanceMatrix.needsUpdate = true
  }
  car.userData.animate(0)
  return car
}
