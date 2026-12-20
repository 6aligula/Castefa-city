/**
 * Vóley playa: pista, balón con gravedad, rival automático, marcador y
 * cámara del partido.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Los
 * partidos se prueban a 15, 30, 60 y 144 fps en test/world.test.js; un
 * cambio de tiempos o física del balón debe pasar todos.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createPerson } from './actors.js'

const gravity = 9.81
const ballRadius = 0.145
const reach = 1.65
const clamp = THREE.MathUtils.clamp
const white = 0xfffcf2, blue = 0x1265cb, yellow = 0xffc129, coral = 0xd8432e
const timber = 0x8f7a5e, timberDark = 0x6f5c45, rope = 0xe6dcc2

// Batch the rigid hardware and painted tapes. The mesh remains see-through
// from both sides, including at the low angle of the walking camera.
function makeCourt() {
  const pieces = []
  function add(shape, color, x, y, z) {
    const colors = new Float32Array(shape.attributes.position.count * 3)
    const tint = new THREE.Color(color)
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
    shape.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    pieces.push(shape.translate(x, y, z))
  }
  const box = (w, h, d, ...args) => add(new THREE.BoxGeometry(w, h, d), ...args)
  const pole = (r, h, ...args) => add(new THREE.CylinderGeometry(r, r, h, 12), ...args)
  for (const s of [-1, 1]) {
    box(8.06, 0.015, 0.06, blue, 0, 0.026, s * 8)
    box(0.06, 0.015, 16, blue, s * 4, 0.026, 0)
    // Rough timber posts and red-taped nets, as on Lluminetes beach.
    const x = s * 4.65
    pole(0.088, 2.62, timber, x, 1.31, 0)
    pole(0.094, 0.05, timberDark, x, 2.62, 0)
    for (const h of [1.435, 2.395]) box(0.56, 0.018, 0.018, rope, s * 4.32, h, 0)
    box(0.065, 1, 0.04, coral, s * 4.02, 1.93, 0)
    for (let i = 0; i < 8; i++) pole(0.017, 0.1, i % 2 ? coral : white, s * 4.02, 2.48 + i * 0.1, 0)
  }
  box(8.1, 0.075, 0.038, coral, 0, 2.393, 0)
  box(8.1, 0.045, 0.03, coral, 0, 1.443, 0)
  const court = new THREE.Mesh(mergeGeometries(pieces), new THREE.MeshLambertMaterial({vertexColors: true}))
  court.castShadow = court.receiveShadow = true
  const net = []
  for (let i = -39; i <= 39; i++) net.push(i / 10, 1.45, 0, i / 10, 2.39, 0)
  for (let i = 1; i < 10; i++) net.push(-4, 1.41 + 0.1 * i, 0, 4, 1.41 + 0.1 * i, 0)
  const wire = new THREE.BufferGeometry()
  wire.setAttribute('position', new THREE.Float32BufferAttribute(net, 3))
  court.add(new THREE.LineSegments(wire, new THREE.LineBasicMaterial({
    color: 0x173247, transparent: true, opacity: 0.46, depthWrite: false
  })))
  return court
}

// Three curved panels per face of a projected cube.
function makeBall() {
  const positions = [], colors = [], indices = []
  const faces = [
    (u,v) => [1,u,v], (u,v) => [-1,v,u],
    (u,v) => [v,1,u], (u,v) => [u,-1,v],
    (u,v) => [u,v,1], (u,v) => [v,u,-1]
  ]
  const p = new THREE.Vector3()
  faces.forEach((face, i) => {
    for (let k = 0; k < 3; k++) {
      const tint = new THREE.Color([white, yellow, blue][(k + i) % 3])
      for (let row = 0; row <= 9; row++) {
        const v = row / 4.5 - 1
        for (let col = 0; col <= 3; col++) {
          const u = (3 * k + col) / 4.5 - 1
          const next = positions.length / 3
          p.set(...face(u + 0.22 * (1 - u*u) * (1 - v*v), v)).normalize()
          p.toArray(positions, positions.length)
          tint.toArray(colors, colors.length)
          if (col && row) indices.push(next-5, next-4, next, next-5, next, next-1)
        }
      }
    }
  })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.scale(ballRadius, ballRadius, ballRadius)
  return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({vertexColors: true}))
}

function groundRing(inner, outer, color, opacity) {
  return new THREE.Mesh(
    new THREE.RingGeometry(inner, outer, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({color, transparent: true, opacity, depthWrite: false})
  )
}

function approach(p, x, z, step) {
  const d = Math.hypot(x - p.x, z - p.z)
  if (d < 0.0001) return
  p.x += (x - p.x) * Math.min(1, step / d)
  p.z += (z - p.z) * Math.min(1, step / d)
}

/**
 * Crea una pista de vóley con su partido.
 * @param {{x:number,z:number,y?:number,angle?:number,training?:boolean}} court
 * @returns {{start:Function, stop:Function, update:Function, getState:()=>object}}
 */
export function createVolley(scene, {x, y = 0, z, angle = 0, training = true}) {
  const root = new THREE.Group()
  root.name = 'Vòlei platja'
  root.position.set(x, y, z)
  root.rotation.y = angle
  scene.add(root)
  const rival = createPerson(3)
  const ball = makeBall(), pos = ball.position, velocity = new THREE.Vector3()
  const shadow = groundRing(0, 1, 0x462e27, 0.3)
  const target = groundRing(0.93, 1, yellow, 0.95)
  const targetFill = groundRing(0, 0.94, yellow, 0.25)
  const timing = groundRing(0.96, 1, white, 0.9)
  target.add(targetFill, timing)
  target.visible = false
  root.add(makeCourt(), rival, ball, shadow, target)
  // The other courts have their own doubles players until the visitor joins.
  function showPlayers(visible) {
    rival.visible = ball.visible = shadow.visible = visible
  }
  showPlayers(training)

  const me = new THREE.Vector3(), ai = rival.position, aim = new THREE.Vector3()
  const look = new THREE.Vector3(), cameraPos = new THREE.Vector3()
  const state = {
    active: false, finished: false, score: 0, opponent: 0, phase: 'idle',
    event: 0, sound: '', message: '', speed: 0, action: 'idle', swing: 0, airborne: false,
    targetX: 0, targetZ: 0, timeToHit: 0, rally: 0
  }
  let time = (Math.abs(x + z) % 10), timer = 0, remaining = 0
  let mySwing = 0, aiSwing = 0, toss = 0, jump = 0, reaction = 0
  let humanWon = false, queued = false, strong = false
  let shotX = 0, shotZ = 0, actor = null, cameraReady = false

  function change(phase, message) {
    state.phase = phase
    state.message = message
    timer = 0
  }
  function sound(name) {
    state.sound = name
    state.event++
  }
  function serve(human) {
    me.set(0, 0, human ? 8.3 : 5)
    ai.set(0, 0, human ? -5 : -8.3)
    state.rally = 0
    jump = mySwing = aiSwing = toss = 0
    queued = strong = false
    change(human ? 'serve' : 'serveAI', human ? 'Tu saque' : 'Saca tu rival')
  }
  function start() {
    Object.assign(state, {active: true, finished: false, score: 0, opponent: 0, speed: 0, action: 'idle'})
    showPlayers(true)
    cameraReady = false
    serve(true)
  }
  function stop() {
    state.active = state.finished = target.visible = false
    if (actor) actor.position.y = y
    actor = null
    showPlayers(training)
    change('idle', '')
  }

  // Solve the parabola through the receiving hand. The same velocities
  // carry a missed shot to the sand, where the actual bounce decides in/out.
  function launch(human, isServe) {
    const count = state.score + state.opponent + state.rally
    let duration
    if (human) {
      const side = Math.abs(shotX) > 0.15 ? Math.sign(shotX) : ai.x > 0 ? -1 : 1
      const power = strong && !isServe
      const width = Math.abs(shotX) > 0.15 ? 3.15 : isServe ? 1.25 : power ? 3.12 : Math.min(3.05, 2.18 + state.rally * 0.15)
      aim.set(side * width, 0, -4.85 + shotZ * 1.25)
      duration = isServe ? 1.82 : power ? 1.12 : 1.49
      // Repeated runs to opposite corners tire the receiver during a rally.
      reaction = 0.34 + 0.075 * Math.cos(count) + Math.min(0.56, 0.067 * Math.max(0, state.rally - 2))
      change('attack', isServe ? 'En juego' : power ? '¡Remate!' : 'En juego')
    } else {
      const sign = me.x > 0.7 ? -1 : me.x < -0.7 ? 1 : Math.sin(count * 2.1 + 1) > 0 ? 1 : -1
      const first = state.rally < 2 && state.score + state.opponent === 0
      aim.set(first ? 0.6 : sign * (2.1 + 0.69 * Math.cos(count * 4)), 0, first ? 5.2 : 4.5 + 1.4 * Math.sin(count * 1.7))
      duration = 1.87 - Math.min(0.31, state.rally * 0.05)
      change('defend', 'Ve al círculo')
    }
    let endX = aim.x + (human ? -0.21 : 0.21)
    const endZ = aim.z + (human ? 0.39 : -0.39)
    const u = pos.z / (pos.z - endZ)
    const netClearance = 2.68 - THREE.MathUtils.lerp(pos.y, 1.94, u)
    if (netClearance > 0) duration = Math.max(duration, Math.sqrt(2 * netClearance / (gravity * u * (1-u))))
    const vy = (1.94-pos.y)/duration + gravity * duration / 2
    // Aim the *bounce* just inside the sideline, even for a cross-court spike.
    const flight = (vy + Math.sqrt(vy * vy + 2 * gravity * (pos.y - ballRadius))) / gravity
    const landingX = clamp(pos.x + (endX-pos.x) * flight / duration, -3.95, 3.95)
    endX = pos.x + (landingX-pos.x) * duration / flight
    aim.x = endX + (human ? 0.21 : -0.21)
    if (!human) target.position.set(aim.x, 0.05, aim.z)
    velocity.set((endX-pos.x)/duration, vy, (endZ-pos.z)/duration)
    remaining = duration
    state.rally++
    queued = strong = false
    sound('hit')
  }
  // Dry sand swallows most of the energy: a low, dead bounce and a short roll.
  function bounce() {
    pos.y = ballRadius
    velocity.x *= 0.32
    velocity.z *= 0.32
    velocity.y = velocity.y < -0.9 ? -velocity.y * 0.24 : 0
  }
  function fly(dt) {
    pos.addScaledVector(velocity, dt)
    pos.y -= gravity * dt * dt / 2
    velocity.y -= gravity * dt
    ball.rotation.x += velocity.z * dt
    ball.rotation.z -= velocity.x * dt
  }
  function award() {
    const inside = Math.abs(pos.x) <= 4 + ballRadius && Math.abs(pos.z) <= 8 + ballRadius
    humanWon = (state.phase === 'attack') === inside
    if (humanWon) state.score++
    else state.opponent++
    state.finished = Math.max(state.score, state.opponent) >= 5
    if (state.finished) change('finished', humanWon ? '¡Has ganado!' : 'Gana tu rival')
    else change('point', !inside ? '¡Fuera!' : humanWon ? '¡Punto para ti!' : 'Punto rival')
    sound(humanWon ? 'point' : 'miss')
    bounce()
  }
  function move(dt, dx, dz) {
    const step = dt * 6.25 / Math.max(1, Math.hypot(dx, dz))
    me.x = clamp(me.x + dx * step, -4.45, 4.45)
    me.z = clamp(me.z + dz * step, 0.86, 8.45)
  }

  function play(dt, input) {
    const dx = input.x || 0, dz = input.z || 0
    const press = input.hit || input.jump
    const phase = state.phase
    if (phase === 'finished' || phase === 'point') {
      fly(dt)
      if (pos.y <= ballRadius) bounce()
      if (state.finished && press && timer > 0.5) start()
      else if (!state.finished && timer >= 1.45) serve(humanWon)
      return
    }
    if (phase === 'serve' || phase === 'serveAI') {
      const human = phase === 'serve'
      const server = human ? me : ai
      if (human && !toss) me.x = clamp(me.x + dx * dt * 3.1, -3.2, 3.2)
      if (!human) move(dt, dx, dz)
      if (!toss && (human ? press : timer >= 1.45)) {
        toss = 0.32
        shotX = dx
        shotZ = dz
      }
      const progress = toss ? 1 - toss / 0.32 : 0
      const height = 1.275 + progress * 0.665 + 1.5 * progress * (1 - progress)
      pos.set(server.x + progress * (human ? 0.21 : -0.21), height, server.z + (human ? -0.396 : 0.396))
      if (toss) {
        if (toss > 0.11 && toss - dt <= 0.11) {
          if (human) mySwing = 0.32
          else aiSwing = 0.32
        }
        toss = Math.max(0, toss - dt)
        if (!toss) launch(human, true)
      }
      return
    }
    const receive = phase === 'defend'
    move(dt, dx, dz)
    if (!receive && state.rally === 1 && !dz && me.z > 5.2) me.z = Math.max(5.2, me.z - dt * 3.65)
    if (receive) {
      if (timer > 0.25) approach(ai, 0, -4.8, dt * 1.06)
      if (press) {
        queued = true
        strong = remaining > -0.05 && remaining <= 0.31
        shotX = dx
        shotZ = dz
      }
      const distance = Math.hypot(me.x - aim.x, me.z - aim.z)
      const near = distance <= reach
      if (queued && near && remaining < 0.25) approach(me, aim.x, aim.z, dt * 8)
      state.message = !near ? 'Ve al círculo' : queued ? 'Golpe preparado' : remaining <= 0.33 ? '¡Remata!' : 'Golpea el balón'
      const tint = near ? queued ? 0x18cf93 : 0x00a9d8 : 0xffa900
      target.material.color.setHex(tint)
      targetFill.material.color.setHex(tint)
      timing.scale.setScalar(1 + Math.max(0, remaining - 0.31) * 0.65)
      timing.material.opacity = remaining > 0.31 ? 0.9 : 0
      if (near && queued && remaining <= 0.11 && !mySwing) {
        mySwing = 0.32
        if (strong) jump = 0.47
      }
    } else {
      if (timer > reaction) approach(ai, aim.x, aim.z, dt * (2.65 + Math.min(0.42, 0.1 * state.score)))
      if (remaining <= 0.11 && ai.distanceTo(aim) < 1.47 && !aiSwing) aiSwing = 0.32
    }
    remaining -= dt
    fly(dt)
    const intercepted = receive ? queued && me.distanceTo(aim) <= reach : ai.distanceTo(aim) <= 1.15
    if (pos.y <= ballRadius) award()
    else if (remaining <= 0 && intercepted && (receive || remaining >= -0.045)) launch(receive, false)
  }

  function frameCamera(dt, camera) {
    // Keep the near sideline in frame on portrait displays.
    const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)
    const back = Math.max(4.5, 3.95 / (tangent * camera.aspect), 3.14 / tangent)
    const drift = me.x * 0.28
    cameraPos.set(drift, 6.75 + 0.35 * (back - 6.6), 8.2 + back + (me.z - 5) * 0.18)
    look.set(drift * 0.5, 1.12, 1.65)
    root.localToWorld(cameraPos)
    root.localToWorld(look)
    camera.position.lerp(cameraPos, cameraReady ? 1 - Math.exp(-5 * dt) : 1)
    camera.lookAt(look)
    cameraReady = true
  }

  function update(dt, input, camera, player) {
    dt = clamp(dt, 0, 0.08)
    time += dt
    if (!state.active) {
      const t = (time / 1.08) % 1
      ai.set(0.6 * Math.sin(time * 0.65), 0, -4.9)
      pos.set(ai.x - 0.21, 1.94 + 0.5 * gravity * 1.08 ** 2 * t * (1 - t), ai.z + 0.39)
      ball.rotation.x += dt * 2.2
      rival.userData.animate(time, 0, t < 0.19 || t > 0.9 ? 'hit' : 'idle')
    } else {
      actor = player
      const mx = me.x, mz = me.z, ax = ai.x, az = ai.z
      const steps = Math.max(1, Math.ceil(dt * 90))
      const step = dt / steps
      for (let i = 0; i < steps; i++) {
        timer += step
        mySwing = Math.max(0, mySwing - step)
        aiSwing = Math.max(0, aiSwing - step)
        jump = Math.max(0, jump - step)
        play(step, i === 0 ? input : {x: input.x, z: input.z})
      }
      const pace = (p, px, pz) => Math.min(6.25, Math.hypot(px - p.x, pz - p.z) / Math.max(dt, 0.001))
      const cheering = state.phase === 'point' || state.finished
      const action = (swing, win, speed) => swing ? 'hit' : cheering && win ? 'cheer' : speed > 3 ? 'run' : speed > 0.1 ? 'walk' : 'idle'
      const aiSpeed = pace(ai, ax, az)
      const aiAction = state.phase === 'serveAI' && !aiSwing ? 'serve' : action(aiSwing, !humanWon, aiSpeed)
      rival.userData.animate(time, aiSpeed, aiAction)
      state.speed = pace(me, mx, mz)
      state.swing = Math.sin(Math.PI * mySwing / 0.32)
      state.airborne = jump > 0
      state.action = state.phase === 'serve' && !mySwing ? 'serve' : action(mySwing, humanWon, state.speed)
      if (jump && !mySwing) state.action = 'jump'
      player.position.copy(me)
      player.position.y += 0.39 * Math.sin(Math.PI * jump / 0.47)
      root.localToWorld(player.position)
      player.rotation.y = angle + Math.PI
      target.visible = state.phase === 'defend'
      state.targetX = aim.x
      state.targetZ = aim.z
      state.timeToHit = target.visible ? remaining : 0
      frameCamera(dt, camera)
    }
    shadow.position.set(pos.x, 0.043, pos.z)
    shadow.scale.setScalar(0.155 + 0.019 * pos.y)
    shadow.material.opacity = 0.42 - pos.y * 0.033
  }
  update(0)
  return {start, stop, update, getState: () => state}
}
