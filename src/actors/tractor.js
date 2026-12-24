/**
 * Tractor de la playa con pala cargadora delantera: chasis, cabina abierta
 * con techo, ruedas de tacos, brazos de la pala, cazo y la arena que lleva.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Solo
 * geometría y animación: la física es physics.js › stepCar con TRACTOR y lo
 * que hace la pala (cargar arena, arrastrar gente), tractor.js.
 *
 * Ejes locales como el coche: +Z hacia delante, +X a la izquierda del
 * conductor, origen en el suelo entre los dos ejes.
 */
import * as THREE from 'three'
import { Shapes, TAU, sin, cos, ink, paint, shade, carShadow } from './mesh.js'
import { bodyMaterial } from './person.js'
import { makeDriver } from './car.js'

const orange = 0xe2701f, rubber = 0x1b1d22, rim = 0xe9dfc8, steel = 0x6d737a, dark = 0x2b2f35, seat = 0x23262b

/**
 * Medidas de la pala, m, en ejes del tractor. Los brazos giran en `pivot`;
 * el cazo cuelga de la punta (`arm` más allá) y se mantiene nivelado.
 * `low`/`high`: ángulo de los brazos sobre la horizontal con la pala abajo y
 * arriba. `floor` y `mouth`: fondo y boca del cazo desde la bisagra.
 */
export const LOADER = {
  pivot: { y: 1.62, z: .15 }, arm: 2.72, low: -.437, high: .78,
  floor: -.42, mouth: .78, width: 2.05,
}

/** Rueda de tractor sobre el eje X: neumático, llanta y tacos en chevron. */
function makeWheel(r, w) {
  const g = new Shapes()
  const ring = (x, rr, n = 22) => Array.from({ length: n }, (_, j) => [x, rr * cos(j * TAU / n), rr * sin(j * TAU / n)])
  g.join(rubber, [ring(-w/2, r*.6), ring(-w/2, r*.94), ring(-w*.42, r), ring(w*.42, r), ring(w/2, r*.94), ring(w/2, r*.6)])
  g.join(rim, [ring(w*.4, r*.6), ring(w*.32, r*.55), ring(w*.2, r*.2)])
  g.join(rim, [ring(-w*.4, r*.6), ring(-w*.32, r*.55), ring(-w*.2, r*.2)])
  g.rod(dark, [w*.21, 0, 0], [w*.26, 0, 0], r*.14, 8)
  for (let i = 0; i < 18; i++) {
    const a = i * TAU / 18, p = (x, da) => [x, (r + .028) * cos(a + da), (r + .028) * sin(a + da)]
    g.rod(rubber, p(0, 0), p(w*.48, .16), .035, 4)
    g.rod(rubber, p(0, .09), p(-w*.48, .25), .035, 4)
  }
  return g.finish()
}

function makeBody() {
  const g = new Shapes()
  // Bastidor y motor con capó redondeado.
  g.box(dark, 0, .62, .45, .62, .34, 3.0)
  g.loft(orange, [[.78, .41, 1.05, 0, 1.0], [1.18, .42, 1.05, 0, 1.0], [1.36, .36, 1.02, 0, 1.0], [1.42, .28, .98, 0, 1.0]])
  g.box(ink, 0, 1.06, 2.06, .7, .44, .04)
  for (let i = 0; i < 5; i++) g.box(steel, 0, .9 + i*.08, 2.085, .62, .02, .02)
  for (const s of [-1, 1]) {
    g.rod(0xfff2c3, [s*.28, 1.3, 2.0], [s*.28, 1.3, 2.07], .07, 10)
    g.box(ink, s*.42, 1.1, 1.0, .02, .2, 1.2)
  }
  g.rod(ink, [.27, 1.4, 1.5], [.27, 2.15, 1.5], .045, 8)
  g.rod(ink, [.27, 2.15, 1.5], [.27, 2.22, 1.56], .045, 8)
  // Plataforma, guardabarros y depósito.
  g.box(dark, 0, 1.0, -.85, 1.3, .08, 1.3)
  for (const s of [-1, 1]) {
    const fender = Array.from({ length: 9 }, (_, i) => {
      const a = Math.PI * i / 8, z = -.9 - .86*cos(a), y = .72 + .86*sin(a)
      return [[s*.7, y, z], [s*1.2, y, z], [s*1.2, y + .06, z], [s*.7, y + .06, z]]
    })
    g.join(orange, fender)
    g.box(orange, s*.68, 1.18, -.9, .06, .36, 1.5)
  }
  g.box(orange, 0, 1.2, -.2, .9, .4, .3)
  // Asiento, volante y palancas.
  g.box(seat, 0, 1.27, -.88, .5, .1, .48)
  g.box(seat, 0, 1.55, -1.12, .48, .5, .08)
  g.rod(ink, [0, 1.2, -.25], [0, 1.55, -.36], .03, 6)
  const wheel = i => [.19*cos(TAU*i/16), 1.6 + .19*sin(TAU*i/16)*.45, -.36 - .19*sin(TAU*i/16)*.89]
  for (let i = 0; i < 16; i++) g.rod(ink, wheel(i), wheel(i + 1), .016, 5)
  g.rod(steel, [.4, 1.05, -.6], [.48, 1.5, -.55], .02, 5)
  g.rod(0xd02a24, [.48, 1.5, -.55], [.48, 1.55, -.55], .04, 6)
  // Arco de seguridad con techo.
  for (const s of [-1, 1]) for (const z of [-1.55, -.15]) g.rod(ink, [s*.66, 1.24, z], [s*.66, 2.62, z], .04, 6)
  g.box(orange, 0, 2.66, -.85, 1.5, .07, 1.6)
  g.box(ink, 0, 2.61, -.85, 1.42, .04, 1.52)
  // Torres donde giran los brazos de la pala.
  for (const s of [-1, 1]) {
    g.box(dark, s*.5, 1.15, LOADER.pivot.z, .12, .95, .3)
    g.rod(steel, [s*.6, LOADER.pivot.y, LOADER.pivot.z], [s*.44, LOADER.pivot.y, LOADER.pivot.z], .06, 8)
  }
  // Contrapeso trasero y enganche.
  g.box(dark, 0, .62, -1.75, .9, .5, .3)
  g.box(steel, 0, .45, -1.95, .2, .1, .2)
  return g.finish()
}

/** Brazos de la pala, sobre +Z desde la bisagra de las torres. */
function makeArms() {
  const g = new Shapes(), L = LOADER.arm
  for (const s of [-1, 1]) {
    g.box(orange, s*.6, 0, L/2 - .05, .12, .2, L + .1)
    g.rod(steel, [s*.6, -.22, .5], [s*.6, -.05, 1.6], .04, 6)
  }
  g.rod(orange, [-.6, 0, L - .45], [.6, 0, L - .45], .07, 8)
  g.rod(steel, [-.7, 0, L], [.7, 0, L], .05, 8)
  return g.finish()
}

/** Cazo abierto hacia delante, con su origen en la bisagra. */
function makeBucket() {
  const g = new Shapes(), { floor, mouth, width } = LOADER, w = width/2
  const back = [[-.12, .42], [-.22, .2], [-.2, -.1], [-.1, floor + .02], [0, floor]]
  // Chapa curva del fondo y la espalda.
  for (let i = 1; i < back.length; i++) {
    const [z0, y0] = back[i - 1], [z1, y1] = back[i]
    g.face(orange, [-w, y0, z0], [w, y0, z0], [w, y1, z1], [-w, y1, z1])
    g.face(orange, [-w, y1, z1], [w, y1, z1], [w, y0, z0], [-w, y0, z0])
  }
  g.box(orange, 0, floor + .015, mouth/2, width, .03, mouth)
  g.box(steel, 0, floor + .02, mouth + .02, width, .04, .08)
  for (let i = 0; i < 7; i++) g.box(steel, -w + .15 + i*(width - .3)/6, floor + .02, mouth + .1, .06, .03, .12)
  for (const s of [-1, 1]) {
    g.face(orange, [s*w, floor, 0], [s*w, floor, mouth], [s*w, .05, .1], [s*w, .42, -.12], [s*w, -.1, -.2])
    g.face(orange, [s*w, -.1, -.2], [s*w, .42, -.12], [s*w, .05, .1], [s*w, floor, mouth], [s*w, floor, 0])
    g.box(dark, s*.6, -.05, -.18, .14, .3, .1)
  }
  return g.finish()
}

/** Montón de arena dentro del cazo; se escala en Y con la carga. */
function makeLoad() {
  const g = new Shapes(), { floor, mouth, width } = LOADER
  g.loft(0xe7c995, [[floor + .03, width*.46, mouth*.5, 0, mouth*.42], [floor + .25, width*.42, mouth*.42, 0, mouth*.35],
    [floor + .45, width*.3, mouth*.26, 0, mouth*.25], [floor + .52, width*.12, mouth*.1, 0, mouth*.22]], 12)
  return g.finish()
}

/** Crea el tractor; `userData.loader` mueve la pala y `userData.animate`, las ruedas. */
export function createTractor() {
  const tractor = new THREE.Group()
  const tyres = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: .05 })
  const big = makeWheel(.74, .44), small = makeWheel(.44, .28)
  const body = new THREE.Mesh(makeBody(), paint)
  const driver = new THREE.Mesh(makeDriver(9).clone(), bodyMaterial)
  driver.position.set(-.356, .8, -.62)
  driver.visible = false
  const arms = new THREE.Group(), bucket = new THREE.Group()
  arms.position.set(0, LOADER.pivot.y, LOADER.pivot.z)
  bucket.position.set(0, 0, LOADER.arm)
  const load = new THREE.Mesh(makeLoad(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }))
  load.visible = false
  bucket.add(new THREE.Mesh(makeBucket(), paint), load)
  arms.add(new THREE.Mesh(makeArms(), paint), bucket)
  const wheels = [], steering = []
  for (const [x, z, geo] of [[.95, -.9, big], [-.95, -.9, big], [.8, 1.3, small], [-.8, 1.3, small]]) {
    const hub = new THREE.Group(), wheel = new THREE.Mesh(geo, tyres)
    hub.position.set(x, geo === big ? .74 : .44, z)
    if (x < 0) wheel.rotation.y = Math.PI
    hub.add(wheel)
    tractor.add(hub)
    wheels.push(wheel)
    if (geo === small) steering.push(hub)
  }
  const shadow = new THREE.Mesh(carShadow, shade)
  shadow.scale.set(1.25, 1, 1.05)
  tractor.add(shadow, body, driver, arms)
  for (const mesh of [body, driver, load, ...wheels, ...arms.children, ...bucket.children]) {
    if (mesh.isMesh) mesh.castShadow = mesh.receiveShadow = true
  }
  tractor.userData.driver = driver
  let turnBig = 0, turnSmall = 0, prevTime
  /**
   * @param {number} time reloj del juego, s
   * @param {number} speed m/s
   * @param {number} steer -1..1
   */
  tractor.userData.animate = (time, speed = 0, steer = 0) => {
    const dt = prevTime === undefined ? 0 : THREE.MathUtils.clamp(time - prevTime, 0, .1)
    prevTime = time
    turnBig += dt * speed / .74
    turnSmall += dt * speed / .44
    wheels.forEach((w, i) => { w.rotation.x = i < 2 ? turnBig : turnSmall })
    for (const hub of steering) hub.rotation.y = .5 * steer
  }
  /**
   * Coloca la pala.
   * @param {number} angle ángulo de los brazos sobre la horizontal, rad
   * @param {number} tip vuelco del cazo para vaciarlo, 0..1
   * @param {number} sand carga de arena, 0..1
   */
  tractor.userData.loader = (angle, tip = 0, sand = 0) => {
    arms.rotation.x = -angle
    bucket.rotation.x = angle + tip * 1.45
    load.visible = sand > .02
    load.scale.set(1, Math.max(.05, sand), 1)
  }
  tractor.userData.loader(LOADER.low)
  return tractor
}
