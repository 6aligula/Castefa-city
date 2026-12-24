/**
 * Descapotables procedurales: carrocería, ruedas, conductor y suspensión
 * visual (cabeceo y balanceo).
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. La física
 * del coche está en physics.js.
 */
import * as THREE from 'three'
import { Shapes, TAU, sin, cos, abs, min, max, ink, white, teal, navy, fabric, paint, glass, shade, footShadow, carShadow } from './mesh.js'
import { head, torso, skinTones, hairTones, outfits, surfaceKinds, bodyMaterial } from './person.js'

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

/** Conductor sentado (manos al volante), en la postura del descapotable. */
export function makeDriver(id) {
  const g = new Shapes(), skin = skinTones[id % skinTones.length]
  g.kindOf = surfaceKinds(skin, hairTones[id % hairTones.length])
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
  const driver = new THREE.Mesh(driverCache.get(id), bodyMaterial)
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
