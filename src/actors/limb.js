/**
 * Brazos sueltos: le quita un brazo a una persona (el hueso se encoge hasta el
 * hombro y queda un muñón) y hace una copia de ese brazo, sin esqueleto, para
 * que el mundo la deje caer. Humor de dibujos animados: lo usa blood.js con Darío y con cualquiera.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Aquí solo hay
 * geometría: la posición y el vuelo del brazo los pone blood.js.
 */
import * as THREE from 'three'

/** Huesos de cada brazo (orden de makeRig en person.js): hombro, codo y muñeca. */
const ARM_BONES = { [-1]: [6, 7, 13], [1]: [11, 12, 14] }
const stumpGeo = new THREE.SphereGeometry(.052, 12, 8)
const stumpMaterial = new THREE.MeshLambertMaterial({ color: 0x9c1016 })

/**
 * Copia del brazo de una persona en la postura de reposo (colgando), con el
 * origen en el hombro. Sale de la malla de detalle alto y usa su material.
 * @param {THREE.Group} actor persona de createPerson
 * @param {-1|1} s brazo: -1 izquierdo, 1 derecho
 * @returns {THREE.Mesh}
 */
export function armPiece(actor, s) {
  const { lods, body } = actor.userData, geo = lods[1], bones = ARM_BONES[s]
  const { skinIndex: j, skinWeight: w } = geo.attributes, index = geo.index.array
  const ours = i => bones.includes(w.getX(i) >= w.getY(i) ? j.getX(i) : j.getY(i))
  const remap = new Map(), keep = []
  for (let t = 0; t < index.length; t += 3) {
    const tri = [index[t], index[t + 1], index[t + 2]]
    if (!tri.every(ours)) continue
    for (const i of tri) {
      if (!remap.has(i)) remap.set(i, remap.size)
      keep.push(remap.get(i))
    }
  }
  const piece = new THREE.BufferGeometry(), old = [...remap.keys()]
  for (const name of ['position', 'normal', 'color', 'kind']) {
    const from = geo.attributes[name]
    if (!from) continue
    const array = new Float32Array(old.length * from.itemSize)
    old.forEach((i, k) => { for (let c = 0; c < from.itemSize; c++) array[k * from.itemSize + c] = from.array[i * from.itemSize + c] })
    piece.setAttribute(name, new THREE.BufferAttribute(array, from.itemSize))
  }
  piece.setIndex(keep)
  // El hombro en reposo: la inversa del hueso da su sitio en la malla.
  const shoulder = new THREE.Vector3().setFromMatrixPosition(body.skeleton.boneInverses[bones[0]].clone().invert())
  piece.translate(-shoulder.x, -shoulder.y, -shoulder.z)
  piece.computeBoundingSphere()
  const mesh = new THREE.Mesh(piece, body.material)
  mesh.scale.copy(body.scale)
  mesh.castShadow = true
  return mesh
}

/**
 * Quita el brazo: encoge su hueso (con él, el codo y la mano) y pone un muñón
 * en el hombro. La animación solo gira huesos, así que no vuelve a crecer.
 * @param {THREE.Group} actor
 * @param {-1|1} s
 */
export function cutArm(actor, s) {
  const { arm } = actor.userData.limbs.find(l => l.s === s)
  arm.scale.setScalar(1e-3)
  const stump = new THREE.Mesh(stumpGeo, stumpMaterial)
  stump.position.copy(arm.position)
  arm.parent.add(stump)
  ;(actor.userData.stumps ??= []).push(stump)
}

/**
 * Le devuelve los brazos (el jugador al revivir): el hueso recupera su tamaño
 * y se quitan los muñones.
 * @param {THREE.Group} actor
 */
export function restoreArms(actor) {
  for (const { arm } of actor.userData.limbs) arm.scale.setScalar(1)
  for (const stump of actor.userData.stumps ?? []) stump.removeFromParent()
  actor.userData.stumps = []
}
