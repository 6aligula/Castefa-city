/**
 * Ondas en el agua alrededor de quien vadea: anillos que nacen en la cintura,
 * se abren y se desvanecen. Más frecuentes y amplias al moverse.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 */
import * as T from 'three'

const RINGS = 4

/**
 * @param {T.Scene} scene
 * @returns {(time:number, dt:number, pos:{x:number,z:number}, depth:number, speed:number)=>void}
 */
export function createWake(scene) {
  const geometry = new T.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2)
  const rings = Array.from({length: RINGS}, () => {
    const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({color: 0xf4fbfb, transparent: true, depthWrite: false}))
    mesh.visible = false
    mesh.renderOrder = 2
    scene.add(mesh)
    return {mesh, age: 1}
  })
  let timer = 0, next = 0
  return (time, dt, pos, depth, speed) => {
    timer += dt
    // A new ring every 0.9 s at rest and every 0.35 s when wading fast.
    if (depth > .08 && timer > next) {
      const ring = rings.reduce((a, b) => a.age > b.age ? a : b)
      ring.age = 0
      ring.mesh.position.set(pos.x, .03, pos.z)
      timer = 0
      next = speed > .5 ? .35 : .9
    }
    for (const ring of rings) {
      ring.age += dt / (1.6 + depth)
      const live = ring.age < 1
      ring.mesh.visible = live
      if (!live) continue
      ring.mesh.scale.setScalar(.35 + ring.age * (1.4 + speed * .25))
      ring.mesh.material.opacity = (1 - ring.age) * .32 * Math.min(1, depth * 4)
    }
  }
}
