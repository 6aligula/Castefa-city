/**
 * Física del jugador a pie y del coche. Módulo puro: sin Three.js, sin DOM.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Cada cambio
 * de constantes o fórmulas debe mantener verdes los tests de
 * test/physics.test.js y las comprobaciones F-FIS-* de docs/FUNCIONALIDADES.md.
 *
 * Unidades SI: metros, segundos, m/s y m/s². El eje Y es vertical. El mundo
 * usa una escala horizontal comprimida (ver geography.js), pero las
 * velocidades y aceleraciones son realistas para que el movimiento lo parezca.
 */

/** Gravedad terrestre, m/s². */
export const GRAVITY = 9.81

/**
 * Parámetros del peatón. Velocidades de una persona adulta: paseo ~1.4 m/s,
 * carrera ligera ~3.5 m/s. Se elevan porque la escala del mapa está comprimida.
 */
export const WALKER = {
  walk: 3.85,          // velocidad al andar, m/s
  run: 7.2,            // velocidad al correr, m/s
  accel: 24,           // aceleración con buen agarre, m/s²
  brake: 30,           // frenada al soltar los controles, m/s²
  airControl: .22,     // fracción de control en el aire
  jumpSpeed: 3.75,     // velocidad vertical inicial: salto de ~0.72 m
  coyote: .1,          // margen tras salir del suelo en el que aún se puede saltar, s
  buffer: .12,         // un salto pulsado justo antes de aterrizar se recuerda, s
}

/** Superficies: multiplicadores de velocidad y agarre. */
export const SURFACES = {
  paved: {speed: 1, grip: 1},
  sand: {speed: .86, grip: .62},   // la arena seca hunde el pie y resta tracción
  water: {speed: .42, grip: .45},  // vadear: el agua frena las piernas
}

/**
 * Crea el estado de un peatón. `pos` puede ser un THREE.Vector3 (se modifica
 * en el sitio) o cualquier objeto con x, y, z.
 * @param {{x:number,y:number,z:number}} pos
 */
export function createWalker(pos) {
  return {pos, vx: 0, vz: 0, vy: 0, lift: 0, grounded: true, airTime: 0, jumpTimer: 0, heading: 0}
}

/** Detiene al peatón en su sitio (viajes, cambios de modo). */
export function resetWalker(s) {
  s.vx = s.vz = s.vy = s.lift = s.airTime = s.jumpTimer = 0
  s.grounded = true
}

/**
 * Avanza un paso de simulación del peatón.
 * @param {object} s estado de createWalker
 * @param {{x:number,z:number,run:boolean,jump:boolean}} input dirección deseada
 *   en coordenadas del mundo (módulo 0..1), carrera y pulsación de salto
 * @param {number} dt segundos
 * @param {{canMove:(x:number,z:number,y:number)=>boolean, surface?:(x:number,z:number)=>{speed:number,grip:number}}} env
 * @returns {{jumped:boolean, landed:number, speed:number, accel:number}} eventos:
 *   landed es la velocidad vertical de impacto (0 si no aterrizó)
 */
export function stepWalker(s, input, dt, env) {
  const ground = (env.surface && env.surface(s.pos.x, s.pos.z)) || SURFACES.paved
  const mag = Math.min(1, Math.hypot(input.x, input.z))
  const top = (input.run ? WALKER.run : WALKER.walk) * ground.speed
  const control = s.grounded ? ground.grip : WALKER.airControl
  const before = Math.hypot(s.vx, s.vz)
  // Aceleración hacia la velocidad deseada, con frenada más fuerte al soltar.
  const tx = mag > .05 ? input.x / Math.max(mag, 1e-6) * top * mag : 0
  const tz = mag > .05 ? input.z / Math.max(mag, 1e-6) * top * mag : 0
  const rate = (mag > .05 ? WALKER.accel : WALKER.brake) * control * dt
  const dx = tx - s.vx, dz = tz - s.vz, gap = Math.hypot(dx, dz)
  if (gap > 0) {
    const k = Math.min(1, rate / gap)
    s.vx += dx * k
    s.vz += dz * k
  }
  // Salto con margen de reacción y memoria de pulsación.
  let jumped = false, landed = 0
  s.jumpTimer = input.jump ? WALKER.buffer : Math.max(0, s.jumpTimer - dt)
  s.airTime = s.grounded ? 0 : s.airTime + dt
  if (s.jumpTimer > 0 && (s.grounded || s.airTime < WALKER.coyote) && s.vy <= 0) {
    s.vy = WALKER.jumpSpeed
    s.grounded = false
    s.jumpTimer = 0
    s.airTime = WALKER.coyote
    jumped = true
  }
  if (!s.grounded || s.lift > 0) {
    s.vy -= GRAVITY * dt
    s.lift += s.vy * dt
    if (s.lift <= 0) {
      landed = -s.vy
      s.lift = 0
      s.vy = 0
      s.grounded = true
    }
  }
  // Movimiento por ejes: se desliza a lo largo de las paredes.
  const x0 = s.pos.x, z0 = s.pos.z
  if (env.canMove(s.pos.x + s.vx * dt, s.pos.z, s.lift)) s.pos.x += s.vx * dt
  else s.vx = 0
  if (env.canMove(s.pos.x, s.pos.z + s.vz * dt, s.lift)) s.pos.z += s.vz * dt
  else s.vz = 0
  const speed = dt > 0 ? Math.hypot(s.pos.x - x0, s.pos.z - z0) / dt : 0
  if (Math.hypot(s.vx, s.vz) > .3) s.heading = Math.atan2(s.vx, s.vz)
  return {jumped, landed, speed, accel: dt > 0 ? (Math.hypot(s.vx, s.vz) - before) / dt : 0}
}

/**
 * Parámetros del descapotable: modelo de bicicleta con motor, frenos,
 * resistencia aerodinámica y de rodadura. Velocidad máxima ~100 km/h.
 */
export const CAR = {
  top: 28,            // m/s
  reverse: 7,         // m/s
  engine: 7.8,        // empuje máximo limitado por agarre, m/s²
  power: 110,         // potencia por masa, m²/s³ (W/kg): a = potencia / v a alta velocidad
  brake: 11,          // frenada de servicio, m/s² (~1.1 g)
  handbrake: 15,      // freno de mano / espacio, m/s²
  drag: .0023,        // coeficiente aerodinámico por masa, 1/m
  rolling: .32,       // resistencia de rodadura, m/s²
  wheelbase: 2.45,    // m
  maxSteer: .58,      // ángulo máximo de las ruedas, rad
  steerRate: 11,      // velocidad de respuesta del volante, 1/s
  bounce: .18,        // fracción de velocidad devuelta al chocar
}

/**
 * Parámetros del tractor de la playa: lento y con mucho par. Máxima ~25 km/h;
 * gira cerrado y apenas rebota (es pesado).
 */
export const TRACTOR = {
  ...CAR,
  top: 7,
  reverse: 3,
  engine: 2.6,
  power: 14,
  brake: 6,
  handbrake: 8,
  drag: .004,
  rolling: .7,
  wheelbase: 2.2,
  maxSteer: .62,
  steerRate: 6,
  bounce: .05,
}

const DEFAULT_CAR = CAR

/** Estado del coche. `pos` como en createWalker; `yaw` en radianes. */
export function createCarState(pos, yaw = 0) {
  return {pos, yaw, v: 0, steer: 0}
}

/**
 * Avanza un paso del coche.
 * @param {object} s estado de createCarState
 * @param {{throttle:number, steer:number, brake:boolean}} input throttle +1
 *   adelante, -1 atrás o freno; steer +1 gira a la izquierda
 * @param {number} dt segundos
 * @param {(x:number,z:number,yaw:number)=>boolean} canPlace comprueba si la
 *   carrocería cabe en esa posición
 * @param {typeof CAR} [CAR] parámetros del vehículo (CAR o TRACTOR)
 * @returns {{impact:number, accel:number, lateral:number}} velocidad perdida
 *   al chocar, aceleración longitudinal y aceleración lateral (m/s²)
 */
export function stepCar(s, input, dt, canPlace, CAR = DEFAULT_CAR) {
  const v0 = s.v
  const t = Math.max(-1, Math.min(1, input.throttle))
  let a = 0
  if (t !== 0 && (Math.sign(t) === Math.sign(s.v) || Math.abs(s.v) < .3)) {
    // Potencia limitada: empuje constante al arrancar y P/v al subir de vueltas.
    const limit = t > 0 ? CAR.top : CAR.reverse
    a = Math.abs(s.v) >= limit ? 0 : t * Math.min(CAR.engine, CAR.power / Math.max(Math.abs(s.v), 1))
  } else if (t !== 0) {
    a = -Math.sign(s.v) * CAR.brake * Math.abs(t)
  }
  a -= CAR.drag * s.v * Math.abs(s.v)
  const braking = t !== 0 && Math.sign(t) !== Math.sign(s.v) && Math.abs(s.v) >= .3
  let v = s.v + a * dt
  // Frenar detiene el coche; no lo pone en marcha atrás en el mismo paso.
  if (braking && Math.sign(v) !== Math.sign(s.v)) v = 0
  // Rozamientos que nunca invierten el sentido de la marcha.
  const friction = (input.brake ? CAR.handbrake : 0) + (t === 0 ? CAR.rolling * 4 : CAR.rolling)
  v = Math.sign(v) * Math.max(0, Math.abs(v) - friction * dt)
  s.v = Math.max(-CAR.reverse, Math.min(CAR.top, v))
  s.steer += (input.steer - s.steer) * (1 - Math.exp(-CAR.steerRate * dt))
  // A más velocidad, menos ángulo de giro disponible (subviraje).
  const angle = s.steer * CAR.maxSteer / (1 + s.v * s.v / 220)
  const yawRate = s.v * Math.tan(angle) / CAR.wheelbase * (input.brake ? 1.35 : 1)
  const steps = Math.ceil(Math.abs(s.v) * dt / .28) || 1
  let impact = 0
  for (let i = 0; i < steps; i++) {
    const yaw = s.yaw + yawRate * dt / steps
    const nx = s.pos.x + s.v * dt / steps * Math.sin(yaw), nz = s.pos.z + s.v * dt / steps * Math.cos(yaw)
    if (!canPlace(nx, nz, yaw)) {
      impact = Math.abs(s.v)
      s.v = -s.v * CAR.bounce
      break
    }
    s.yaw = yaw
    s.pos.x = nx
    s.pos.z = nz
  }
  return {impact, accel: dt > 0 ? (s.v - v0) / dt : 0, lateral: s.v * yawRate}
}

/**
 * Huella de un coche en planta: tres círculos a lo largo del eje (el mismo
 * molde para el descapotable y para el tráfico).
 */
export const CAR_BODY = {offsets: [-1.17, 0, 1.17], radius: .93}

/**
 * Distancia de un punto a la carrocería de un coche (0 o menos: dentro).
 * @param {number} x posición del coche
 * @param {number} z
 * @param {number} yaw rumbo del coche, rad
 * @param {number} px punto
 * @param {number} pz
 */
export function carGap(x, z, yaw, px, pz) {
  const dx = Math.sin(yaw), dz = Math.cos(yaw)
  let gap = Infinity
  for (const u of CAR_BODY.offsets) gap = Math.min(gap, Math.hypot(px - x - u * dx, pz - z - u * dz))
  return gap - CAR_BODY.radius
}

/** Si dos coches se tocan. Cada uno, {x, z, yaw}. */
export function carsTouch(a, b) {
  const dx = Math.sin(b.yaw), dz = Math.cos(b.yaw)
  return CAR_BODY.offsets.some(u => carGap(a.x, a.z, a.yaw, b.x + u * dx, b.z + u * dz) < CAR_BODY.radius)
}

/** Fases de una caída, s: vuelo, tumbado y levantarse. */
export const TUMBLE={flight:.5,lying:2.3,up:3}
/**
 * Caída de espaldas tras un golpe, sin estado: pose en el instante t.
 * @param {number} t segundos desde el golpe
 * @returns {{slide:number, lift:number, tilt:number, flying:boolean, done:boolean}}
 *   slide 0..1 recorrido hacia atrás, lift altura en m y tilt giro sobre X en rad
 */
export function tumble(t){
  const f=Math.min(1,Math.max(0,t/TUMBLE.flight)),u=Math.min(1,Math.max(0,(t-TUMBLE.lying)/(TUMBLE.up-TUMBLE.lying)))
  const flat=f*f*(3-2*f)*(1-u*u*(3-2*u))
  return {slide:1-(1-f)**2,lift:2.2*f*(1-f)+.13*flat,tilt:-Math.PI/2*flat,flying:f<1,done:t>=TUMBLE.up}
}
