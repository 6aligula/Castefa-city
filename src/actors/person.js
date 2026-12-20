/**
 * Personas procedurales: cabeza, torso, ropa (de calle o de baño),
 * esqueleto y animación de andar, correr, saltar, golpear, sentarse.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. La
 * posición en el mundo la pone el controlador; aquí solo se anima el cuerpo.
 */
import * as THREE from 'three'
import { Shapes, TAU, sin, cos, abs, min, max, ink, white, teal, navy, shade, footShadow } from './mesh.js'
import { head, surfaceKinds } from './head.js'
import { personMaterial } from './skin.js'
import { hairCards, hairMaterial } from './hair.js'
export { head, surfaceKinds }

/** Material compartido de todas las personas (tela, piel, pelo y ojos). */
export const bodyMaterial = personMaterial()
/** Distancia (m) por debajo de la cual se usa la malla de detalle alto. */
export const DETAIL_DISTANCE = 30

const people = new Map()
export const skinTones = [0xc98155, 0xd89562, 0x8a4c35, 0xeeaf7b, 0xac6848, 0x6b3b2b, 0xe9a579]
export const hairTones = [0x2a1c20, 0x673a2b, 0x261d1e, 0xd68d43, 0x322128, 0xae562c, 0x48322d]
export const outfits = [
  [teal, navy], [0xffcb45, 0x28455a], [white, 0xd64d41], [0xfe6048, navy],
  [0x116c78, 0xffac41], [0x9d81df, 0x262843], [0xec8554, 0x2e5daf],
  [0x347bd6, 0xffce70], [0xe8edcd, 0x21736f], [0xff7282, 0x80324a]
]

// swim: bare chest for broad builds, a one-piece swimsuit for slim ones.
export function torso(g, id, skin, slim, shirt, shorts, swim = false) {
  if (swim) shirt = slim ? shorts : skin
  const shoulder = slim ? .17 : .208, waist = slim ? .136 : .154
  // Slim builds are the women: chest and wider hips. Broad builds keep the
  // original chest, which the shirt prints below are fitted to.
  const bust = slim ? .028 : 0, hip = slim ? .018 : 0
  const tank = id % 5 !== 2
  const rib = swim && !slim ? skin : id === 0 ? 0x08777e : shorts
  const contrast = shirt === white ? navy : white
  g.loft(skin, [[1.43, .075, .064], [1.5, .056, .054], [1.575, .052, .05]])
  // Swimwear: trunks for broad builds; bikini (even ids) or a strapless
  // one-piece for slim ones. No shirt prints or stripes on bare skin.
  const swimwear = i => !slim ? (i === 0 ? shorts : skin)
    : id % 2 === 0 ? (i === 0 || i === 4 ? shorts : skin) : (i <= 5 ? shorts : skin)
  g.loft((i, j) => {
    if (swim) return swimwear(i)
    if (i === 0) return rib
    if (tank && (j === 1 || j === 5)) return i < 4 ? rib : contrast
    if (id > 3 && id % 4 === 3 && (i === 2 || i === 4)) return white
    if (id > 3 && id % 4 === 0 && i < 3) return shorts
    return shirt
  }, [
    [.953, waist + .025 + hip, .121], [.974, waist + .024 + hip, .121],
    [1.056, waist, .101], [1.164, waist + .008, .107 + bust * .2, 0, bust * .1],
    [1.257, shoulder * .93, .124 + bust, 0, bust * .55], [1.327, shoulder, .136 + bust * .55, 0, bust * .35],
    [1.427, shoulder, .111], [1.466, shoulder * .84, .09],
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

function buildPerson(id, slim, armX, hipX, swim = false, detail = 1) {
  const g = new Shapes(true, 50, detail)
  const skin = skinTones[id % skinTones.length], hair = hairTones[(id * 3) % hairTones.length]
  g.kindOf = surfaceKinds(skin, hair)
  const [shirt, shorts] = outfits[id % outfits.length]
  g.joint = 0
  // Pelvis: a rounded crotch between the thighs, not a flat panel.
  g.loft(shorts, [[.8, .05, .06, 0, -.01], [.83, hipX + .045, .085, 0, -.008], [.87, hipX + .08, .112, 0, -.004], [.903, hipX + .093, .128], [.988, .162 + (slim ? .012 : 0), .108]])
  g.joint = 1
  torso(g, id, skin, slim, shirt, shorts, swim)
  g.joint = 2
  head(g, id, skin, hair, slim && id % 3 !== 2, !slim && id % 3 === 1)
  for (const s of [-1, 1]) {
    const thigh = s === -1 ? 3 : 8
    const calf = thigh + 1, foot = thigh + 2, arm = thigh + 3, elbow = thigh + 4
    const x = s * hipX, ax = s * armX
    const hem = slim ? .732 : .628
    g.joint = thigh
    // Bare legs under a bikini or swimsuit; trunks keep their trim.
    const leg = swim && slim ? skin : (i => i === 1 ? white : shorts)
    g.loft(leg, [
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
    if (swim) {
      // Barefoot on the sand: sole, arch, toes and heel.
      g.loft(skin, [[.004, .03, .1, x, .045], [.022, .04, .118, x, .048], [.05, .038, .1, x, .03],
        [.085, .034, .06, x, .004], [.11, .033, .042, x]], 8)
      for (let t = 0; t < 5; t++) {
        const tx = x + s * (-.024 + t * .012), len = t ? .016 : .021
        g.rod(skin, [tx, .012, .136], [tx, .009, .136 + len], t ? .006 : .009, 5, t ? .005 : .0075)
      }
    } else {
    // Trainer: rubber sole, upper sloping down to the toe, padded collar.
    g.loft(0xd2d3cc, [[0, .046, .14, x, .055], [.013, .049, .145, x, .055], [.027, .048, .143, x, .055]], 10)
    g.loft(white, [[.027, .045, .138, x, .052], [.05, .046, .13, x, .046], [.076, .044, .107, x, .026],
      [.1, .041, .076, x, .002], [.124, .042, .058, x, -.012], [.138, .044, .055, x, -.012]], 10)
    g.loft(navy, [[.137, .041, .052, x, -.012], [.143, .037, .047, x, -.014]], 10)
    g.box(navy, x, .085, -.074, .05, .05, .016)
    g.rod(shirt, [x + s*.045, .045, -.03], [x + s*.047, .075, .06], .009, 4)
    // Laces across the instep, close up only.
    if (detail > 1) for (let k = 0; k < 4; k++) {
      const y = .081 + k * .011, z = .072 - k * .019
      g.rod(0xb9bdbf, [x - .018, y, z], [x + .018, y, z], .0028, 4)
    }
    if (id === 0) {
      g.loft(i => i === 1 ? teal : white, [
        [.118, .042, .049, x], [.155, .041, .047, x],
        [.164, .041, .047, x], [.172, .041, .047, x]
      ])
    }
    }
    g.joint = arm
    const r = slim ? .052 : .066
    // Close up, hand() replaces the two mitten rows at the bottom.
    const cut = detail > 1 ? 2 : 0
    g.loft(i => (!swim && id % 5 === 2 && i + cut >= 6) ? shirt : skin, [
      [.803, .024, .026, ax, .005, elbow], [.864, .033, .045, ax, .006, elbow],
      [.916, .029, .034, ax, 0, elbow], [1.058, r*.8, r*.83, ax, 0, elbow],
      [1.118, r*.76, r*.76, ax, 0, elbow], [1.166, r*.74, r*.74, ax],
      [1.289, r, r*1.04, ax], [1.392, r*1.12, r*1.18, ax],
      [1.446, r*.93, r*.95, ax], [1.466, r*.52, r*.62, ax - .012*s]
    ].slice(cut))
    g.joint = elbow
    if (detail > 1) hand(g, skin, ax, s)
    else g.rod(skin, [ax, .89, .031], [ax - s*.018, .843, .047], .015)
    if (s === 1 && id % 3 === 0) {
      g.rod(ink, [ax, .922, 0], [ax, .952, 0], .04, 8)
      g.box(navy, ax + .036, .937, 0, .009, .039, .035)
    }
  }
  return g.finish()
}

/**
 * Mano relajada colgando junto al muslo: palma, cuatro dedos algo doblados
 * hacia dentro y el pulgar por delante. Solo en el detalle alto.
 */
function hand(g, skin, ax, s) {
  // Palm: ~3 cm thick (x) and ~8.5 cm wide (z), thumb side forward.
  g.loft(skin, [[.79, .011, .036, ax - s * .004, .005], [.808, .0135, .042, ax - s * .002, .005],
    [.85, .015, .043, ax, .005], [.885, .017, .035, ax, .003], [.918, .028, .033, ax, 0]], 8)
  for (const [k, z] of [[0, -.026], [1, -.009], [2, .008], [3, .024]]) {
    const len = [.062, .07, .066, .052][k], r = [.0068, .0078, .0078, .0074][k]
    const top = [ax - s * .003, .795, z], mid = [ax - s * .006, .795 - len * .55, z + .002]
    g.rod(skin, top, mid, r, 5, r * .92)
    g.rod(skin, mid, [ax - s * .012, .795 - len, z + .008], r * .92, 5, r * .75)
  }
  g.rod(skin, [ax - s * .004, .86, .03], [ax - s * .009, .826, .047], .0095, 5, .0085)
  g.rod(skin, [ax - s * .009, .826, .047], [ax - s * .013, .8, .055], .0085, 5, .0068)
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
  if (!people.has(key)) people.set(key, [buildPerson(id, slim, armX, hipX, swim), buildPerson(id, slim, armX, hipX, swim, 2)])
  const [far, near] = people.get(key)
  const cap = id % 6 === 4
  if (!cap && !people.has('hair' + id)) {
    people.set('hair' + id, hairCards(id, hairTones[(id * 3) % hairTones.length], slim && id % 3 !== 2, 2))
  }
  const actor = new THREE.Group()
  const mesh = new THREE.SkinnedMesh(far, bodyMaterial)
  // Level of detail: the camera pass picks the mesh for the next frame
  // (shadow passes use orthographic cameras and are ignored).
  const at = new THREE.Vector3()
  mesh.onBeforeRender = (renderer, scene, camera) => {
    if (!camera.isPerspectiveCamera) return
    const close = camera.position.distanceTo(mesh.getWorldPosition(at)) < DETAIL_DISTANCE
    mesh.geometry = close ? near : far
    if (locks) locks.visible = close
  }
  const shadow = new THREE.Mesh(footShadow, shade)
  const { hips, back, neck, limbs } = makeRig(mesh, armX, hipX)
  // Hair strands share the body's skeleton; only drawn up close.
  const locks = cap ? null : new THREE.SkinnedMesh(people.get('hair' + id), hairMaterial())
  if (locks) {
    locks.bind(mesh.skeleton, mesh.bindMatrix)
    locks.visible = false
    locks.castShadow = true
    locks.frustumCulled = false
    mesh.add(locks)
  }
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
