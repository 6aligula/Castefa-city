/**
 * Cámara en tercera persona que sigue al peatón o al coche.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. La cámara del
 * partido de vóley es otra y vive en volley.js.
 *
 * El objetivo se sigue con un muelle crítico (sin rebote) para suavizar los
 * tirones. Si un edificio tapa la vista, la cámara se acerca al instante y se
 * aleja despacio, como un brazo de cámara real.
 */
import * as T from 'three'

/**
 * @param {T.PerspectiveCamera} camera
 * @param {{blocked:(x:number,z:number,r:number,y:number,camera:boolean)=>boolean}} solids
 */
export function createFollowCamera(camera, solids) {
  const target = new T.Vector3(), aim = new T.Vector3()
  let reach = 0, ready = false
  return {
    /** Coloca la cámara sin suavizado en el próximo update (viajes). */
    snap() { ready = false },
    /**
     * @param {number} dt segundos
     * @param {{pos:{x:number,z:number}, yaw:number, pitch:number, zoom:number, riding:boolean, lift:number}} view
     * @returns {number} distancia final entre cámara y objetivo, m
     */
    update(dt, {pos, yaw, pitch, zoom, riding, lift}) {
      const d = (riding ? 8.2 : 4.85) * zoom * (camera.aspect < 1 ? 1.19 : 1)
      target.set(pos.x, (riding ? 1.31 : 1.75) + lift * .43, pos.z)
      if (!ready) { aim.copy(target); reach = d }
      else aim.lerp(target, 1 - Math.exp(-dt * (riding ? 10 : 16)))
      const x = -Math.sin(yaw) * Math.cos(pitch), z = -Math.cos(yaw) * Math.cos(pitch)
      let r = d
      for (let i = .45; i < d; i += .18) {
        if (solids.blocked(aim.x + i * x, aim.z + i * z, .16, aim.y + Math.sin(pitch) * i, true)) { r = i - .16; break }
      }
      reach = !ready || r < reach ? r : reach + (r - reach) * (1 - Math.exp(-dt * 3.5))
      ready = true
      camera.position.set(aim.x + x * reach, Math.max(.4, aim.y + Math.sin(pitch) * reach), aim.z + z * reach)
      camera.lookAt(aim)
      camera.updateMatrixWorld()
      return reach
    }
  }
}
