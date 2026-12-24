/**
 * Personas procedurales: cabeza, torso, ropa (de calle o de baño),
 * esqueleto y animación de andar, correr, saltar, golpear, sentarse.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. La
 * posición en el mundo la pone el controlador; aquí solo se anima el cuerpo.
 */
import * as THREE from 'three'
import { Shapes, TAU, sin, cos, abs, min, max, white, teal, navy, shade, footShadow } from './mesh.js'
import { armMesh, legMesh, torso, contour } from './body.js'
import { head, surfaceKinds } from './head.js'
import { personMaterial } from './skin.js'
import { hairCards, hairMaterial } from './hair.js'
export { head, surfaceKinds, torso }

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

function buildPerson(id, slim, armX, hipX, swim = false, detail = 1, own = null) {
  const g = new Shapes(true, 50, detail)
  const skin = own?.skin ?? skinTones[id % skinTones.length], hair = own?.hair ?? hairTones[(id * 3) % hairTones.length]
  g.kindOf = surfaceKinds(skin, hair)
  const [shirt, shorts] = own ? [own.shirt, own.shorts] : outfits[id % outfits.length]
  g.joint = 0
  // Escotadura redondeada entre los dos muslos.
  g.loft(shorts, [[.807, .043, .066, 0, -.009], [.829, hipX + .036, .081, 0, -.006], [.87, hipX + .072, .111, 0, -.003], [.912, hipX + .083, .123], [.953, .162, .119], [.988, .153, .104]])
  g.joint = 1
  torso(g, id, skin, slim, shirt, shorts, swim, !!own)
  g.joint = 2
  head(g, id, skin, hair, slim && id % 3 !== 2, !slim && id % 3 === 1, !!own?.bald)
  const look = {slim,swim,skin,shirt,shorts,id}
  for (const s of [-1, 1]) {
    const thigh = s === -1 ? 3 : 8
    legMesh(g,look,s,s*hipX,thigh)
    armMesh(g,look,s,s*armX,thigh+3)
  }
  if (detail > 1) contour(g)
  const geo = g.finish()
  blendJoints(geo)
  return geo
}

// La piel reparte el peso entre los dos huesos cerca de las articulaciones.
// Se conservan las manos, el empeine y los hombros durante el saque.
function blendJoints(geo) {
  const { position:p, skinIndex:joint, skinWeight:w } = geo.attributes
  const soft = THREE.MathUtils.smoothstep
  for (let i=0;i<p.count;i++){
    const bone=joint.getX(i), y=p.getY(i)
    if (bone === 1 && y < 1.051) {
      // La cintura queda sujeta al pantalón aunque el torso gire al correr.
      const k = soft(y,.948,1.051)
      joint.setXY(i,0,1)
      w.setXY(i,1-k,k)
      continue
    }
    if (bone < 3) continue
    const base=bone<8?3:8
    let a,b,t
    if (bone >= base+3) {
      if (y < .929) {
        a = base===3 ? 13 : 14
        b = base+4
        t = soft(y,.877,.929)
      } else if(y>1.425){
        a=base+3; b=1
        t=soft(y,1.425,1.471)*.53
      }else if(y>1.078&&y<1.195){
        a=base+4; b=base+3
        t=soft(y,1.078,1.195)
      }else continue
    }else if(y>.442&&y<.574){
      a=base+1; b=base
      t=soft(y,.442,.574)
    }else if(y>.838){
      a=base; b=0
      t=soft(y,.838,.913)
    }else continue
    joint.setXY(i,a,b)
    w.setXY(i,1-t,t)
  }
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
  for (const limb of limbs) limb.wrist = bone(limb.elbow,0,-.238)
  mesh.bind(new THREE.Skeleton(joints))
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.26)
  return { hips, back, neck, limbs }
}

/**
 * Crea una persona con esqueleto animado. Las semillas 0-3 son fijas
 * (0 = jugador, 3 = rival); el resto varía ropa, piel y pelo.
 * @param {number} [seed]
 * @param {{swim?:boolean, look?:{name:string,skin:number,hair:number,shirt:number,shorts:number,width?:number,hat?:boolean,gesture?:boolean,bald?:boolean,old?:boolean}}} [options]
 *   swim: ropa de baño; look: aspecto propio de un personaje con nombre
 *   (bald: calvo, sin mechones; old: anciano, algo encorvado)
 */
export function createPerson(seed = 0, { swim = false, look = null } = {}) {
  const n = Math.abs(seed | 0)
  const id = n < 4 ? n : 4 + (n - 4) % 24
  const slim = id % 4 === 1 || id % 4 === 2
  const width = id<4?0:((id*17)%7-3)*.002
  const armX = (slim ? .176 : .201)+width, hipX = slim ? .099 : .095
  const key = id + (swim ? 's' : '') + (look?.name ?? ''), hairKey = 'hair' + id + (look?.name ?? '')
  if (!people.has(key)) people.set(key, [buildPerson(id, slim, armX, hipX, swim, 1, look), buildPerson(id, slim, armX, hipX, swim, 2, look)])
  const [far, near] = people.get(key)
  const cap = id % 6 === 4 || !!look?.hat || !!look?.bald // sin mechones bajo la gorra ni en los calvos
  if (!cap && !people.has(hairKey)) {
    people.set(hairKey, hairCards(id, look?.hair ?? hairTones[(id * 3) % hairTones.length], slim && id % 3 !== 2, 2))
  }
  const actor = new THREE.Group()
  const mesh = new THREE.SkinnedMesh(far, bodyMaterial)
  // Solo la cámara de juego decide el nivel de detalle, nunca las de sombras.
  const at = new THREE.Vector3()
  mesh.onBeforeRender = (renderer, scene, camera) => {
    if (!camera.isPerspectiveCamera) return
    const close = camera.position.distanceTo(mesh.getWorldPosition(at)) < DETAIL_DISTANCE
    mesh.geometry = close ? near : far
    if (locks) locks.visible = close
  }
  const shadow = new THREE.Mesh(footShadow, shade)
  const { hips, back, neck, limbs } = makeRig(mesh, armX, hipX)
  // Los mechones comparten esqueleto con el cuerpo y aparecen solo de cerca.
  const locks = cap ? null : new THREE.SkinnedMesh(people.get(hairKey), hairMaterial())
  if (locks) {
    locks.bind(mesh.skeleton, mesh.bindMatrix)
    locks.visible = false
    locks.castShadow = true
    locks.frustumCulled = false
    mesh.add(locks)
  }
  if (id !== 0 && id !== 3) {
    const height=(slim ? .9 : .96) + (id * 11 % 10) * .009
    const width=height*(look?.width ?? .96 + .015*((id*13)%7))
    mesh.scale.set(width,height,width)
  }
  mesh.castShadow = mesh.receiveShadow = true
  actor.add(shadow, mesh)

  let lastTime, lastAction, motion = 0, phase = (seed * .618) % 1, hitTime = 0
  let lean = 0, bank = 0, squash = 0
  /**
   * Anima el esqueleto. La posición y la altura del salto las pone el
   * controlador del mundo; aquí solo se mueve el cuerpo.
   * @param {number} time reloj del juego, s
   * @param {number} speed velocidad horizontal, m/s
   * @param {'idle'|'walk'|'run'|'jump'|'hit'|'serve'|'sit'|'cheer'|'bat'|'saw'|'dance'|'sniff'|'awl'} action
   *   awl: pinchazo con el punzón (avance en body.swing); dance: baila en el sitio; sniff: se lleva una mano a la nariz y agacha la cabeza
   * @param {{accel?:number, turn?:number, landed?:number, swing?:number, low?:boolean}} [body] aceleración
   *   longitudinal (m/s²), velocidad de giro (rad/s) e impacto al aterrizar (m/s)
   *   y avance del golpe con el bate o la motosierra (0..1), bajo si el otro está en el suelo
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
    const serve = action === 'serve', saw = action === 'saw', bat = action === 'bat' || saw
    const dance = action === 'dance', sniff = action === 'sniff', awl = action === 'awl'
    // Ritmo del baile; los ancianos van algo más despacio.
    const beat = time * (look?.old ? 4.6 : 6.4) + seed * 1.7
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
    const idle = (1 - motion) * (hit || air || sit || cheer || serve || bat || awl ? 0 : 1)
    // En reposo una pierna soporta más peso y el hombro opuesto desciende.
    // Balanceo lento para que el apoyo cambie sin deslizar los pies.
    const shift = idle * sin(time*.66 + 1.2 + seed*3.1)
    const twist = .055 * idle * sin(time*.83 + seed*4.4)
    // La cadera se aproxima al suelo en el contacto y amortigua el salto.
    hips.position.y = sit ? .143 : .904 - motion * (.012 + .051 * swing ** 2) + idle * breath * .002 - squash * .1
    hips.position.x = sit ? 0 : -.029 * sin(cycle) * motion + .036 * shift
    hips.rotation.z = .045 * shift + .018 * motion * sin(cycle)
    back.rotation.set(.015 + motion * (.065 + .115 * running) - (air ? .13 : 0) + lean + squash * .18 - .14*Number(sit),
      -.16 * motion * swing + twist, .018 * motion * sin(cycle) + .012 * breath * idle - .081*shift + bank)
    neck.rotation.set(-back.rotation.x * .8 + idle * (.03 * breath + .015),
      -back.rotation.y * .72 + idle * .14 * sin(time * 1.05 + seed), .025*shift)
    if (dance) {
      // Rebote de rodillas a cada tiempo y vaivén de cadera y hombros.
      hips.position.y -= .035 * (1 + sin(beat * 2))
      hips.position.x += .04 * sin(beat)
      hips.rotation.z += .07 * sin(beat)
      back.rotation.y += .22 * sin(beat)
      back.rotation.z -= .06 * sin(beat)
      neck.rotation.z = .1 * sin(beat + .6)
    }
    if (sniff) {
      // Inclinado sobre la barra, la cabeza baja hacia la mano.
      back.rotation.x += .32
      neck.rotation.x = .1 + .08 * sin(time * 3 + seed)
    }
    if (look?.old) {
      // Espalda cargada; la cabeza se endereza para mirar al frente.
      back.rotation.x += .17
      neck.rotation.x -= .1
    }

    const ease3 = THREE.MathUtils.smoothstep, w = body.swing || 0
    if (saw) {
      // Motosierra: la levanta a la derecha, tajo en diagonal hacia delante y abajo, y la recoge.
      const cut = ease3(w, .3, .58) * (1 - ease3(w, .78, 1))
      back.rotation.y = .45 * ease3(w, 0, .3) - .9 * ease3(w, .3, .58) + .45 * ease3(w, .78, 1)
      back.rotation.x += .1 + (body.low ? .7 : .32) * cut
      neck.rotation.y = -back.rotation.y * .75
    } else if (awl) {
      // Pinchazo: recoge el brazo, lo lanza al frente con el cuerpo y lo saca.
      const thrust = ease3(w, .15, .45) * (1 - ease3(w, .62, 1))
      back.rotation.y = .25 - .5 * thrust
      back.rotation.x += .06 + .2 * thrust
      neck.rotation.y = -back.rotation.y * .7
    } else if (bat) {
      // Carga a la derecha, barrido rápido a la izquierda y vuelta.
      back.rotation.y = -1.15 * ease3(w, 0, .3) + 2.3 * ease3(w, .34, .62) - 1.15 * ease3(w, .72, 1)
      back.rotation.x += body.low ? .75 * ease3(w, .2, .5) * (1 - ease3(w, .75, 1)) : .1
      neck.rotation.y = -back.rotation.y * .75
    }
    for (const { s, thigh, knee, foot, arm, elbow, wrist } of limbs) {
      // La cinemática inversa del apoyo parte de la planta del pie.
      // Solo se despega el talón al recuperar la pierna de atrás.
      const p = (phase + (s === 1 ? .5 : 0)) % 1
      const t = max(0, (p - stance) / (1 - stance))
      const lift = sin(Math.PI * t) * (1 + .44 * cos(Math.PI * t))
      const z = idle * s * (id===0?.054:.024+.046*sin(seed*2.7)) + motion * length * .5 * (t > 0 ? -cos(Math.PI * t) - .31 * sin(TAU*t) : 1 - 2*p/stance)
      const lateral = s*(.012*motion + idle*(slim?.024:.057))-hips.position.x
      const dy = hips.position.y + s*hipX*hips.rotation.z - .113 - motion * lift * (.133 + .18 * running)
      const projected = Math.hypot(dy,lateral)
      let bend = 2 * Math.acos(min(1, Math.hypot(projected, z) / .8))
      let leg = -Math.atan2(z, projected) - bend / 2
      let ankle = motion * lift * (.53 + .46 * running) - leg - bend
      let reach = .212 + .08*s*shift + motion * (.5 + .21 * running) * (s < 0 ? swing : -swing)
      let flex = -.42 - motion * (.29 + .59 * running) + .045*s*shift
      let spread = .153 + idle * (.012*breath + .007*sin(seed*17+s)) + motion*.029
      if ((id>3 && id%3===0 || look?.gesture) && s===(id%2?1:-1)) {
        // Algunos paseantes gesticulan con un brazo al hablar.
        const gesture=idle * THREE.MathUtils.smoothstep(sin(time*1.1 + id),-.35,.6)
        reach -= gesture*.11
        flex -= gesture*(1.12+.27*sin(time*4+id))
      }
      if (air || hit) {
        if (air || actor.position.y > .18) {
          leg = s===1 ? -.82 : -.21
          bend = s===1 ? .98 : 1.03
          ankle = .27
        }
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
        leg = -1.91 + .14*s
        bend = .78 - .28*s
        ankle = .19
        reach = .71
        flex = -.34
        spread = .17
      } else if (cheer) {
        reach = -2.48 + .27 * sin(time * 13 + s)
        spread = .54
        flex = -.44
      } else if (dance) {
        // Brazos flexionados que suben y bajan alternos; de vez en cuando, uno al aire.
        const up = s === (id % 2 ? 1 : -1) && sin(time * .7 + seed) > .55
        reach = up ? -2.6 + .2 * sin(beat * 2) : -.9 - .45 * sin(beat + (s < 0 ? 0 : Math.PI))
        flex = up ? -.3 : -1.35 - .2 * sin(beat * 2)
        spread = .3
      } else if (sniff) {
        // Una mano a la nariz; la otra, apoyada en la barra.
        reach = s === 1 ? -.85 : -.55
        flex = s === 1 ? -2.15 - .05 * sin(time * 9) : -.5
        spread = s === 1 ? -.05 : .2
      } else if (awl) {
        // La mano del punzón (la izquierda del esqueleto, la del bate) va y vuelve; la otra, de guardia.
        const thrust = ease3(w, .15, .45) * (1 - ease3(w, .62, 1))
        reach = s === -1 ? -.55 - 1.05 * thrust : -.5
        flex = s === -1 ? -1.7 + 1.5 * thrust : -1.25
        spread = s === -1 ? .05 : .2
      } else if (saw) {
        // Brazos hacia delante, a la altura de la cintura, temblando con el motor.
        reach = -.95 + .025 * sin(time * 71)
        flex = -.62
      } else if (bat) {
        reach = -1.34
        flex = -.34
      }
      const roll = sit ? s*.09 : Math.atan2(lateral,max(.2,dy))
      thigh.rotation.set(leg,0,roll-hips.rotation.z,'ZXY')
      knee.rotation.x = bend
      foot.rotation.set(ankle,s*(.04+idle*.107),-roll,'XZY')
      const turnArm = (serve||hit||air||cheer||dance) ? 0 : sniff ? (s === 1 ? .55 : 0) : -s*(idle*.21 + motion*.19)
      arm.rotation.set(reach,turnArm,s*spread,'ZXY')
      if (bat) arm.rotation.set(reach, -s * (s < 0 ? .3 : .62), 0, 'YXZ') // las dos manos al mango
      elbow.rotation.set(flex, 0, serve ? -s*.15 : -s*(.052*idle+.075*motion))
      // Giro del pulgar hacia el balón y recogida de la mano al correr.
      wrist.rotation.set(sit ? .25 : hit ? .27*strike : -.058*motion,
        sit ? s*.6 : hit ? s*.77 : -s*(.2+.22*motion),
        serve ? -s*.09 : -s*(.054*idle+.24*motion))
    }
    // El desplazamiento vertical del salto lo controla el mundo.
    shadow.visible = !air && !(hit && actor.position.y > .18)
  }
  // neck y back, para accesorios de la cabeza y el torso; hand, para el bate;
  // limbs, body y lods, para separar un brazo (actors/limb.js).
  Object.assign(actor.userData, { neck, back, hand: limbs.find(l => l.s === -1).wrist, limbs, body: mesh, lods: [far, near] })
  actor.userData.animate(0)
  return actor
}
