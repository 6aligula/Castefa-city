/**
 * El Cabezón: un ser negro como el carbón con una cabeza enorme, tanta masa
 * que tiene gravedad propia. Pasea por la arena y, si ve al jugador, se le
 * acerca despacio. Cerca te arrastra hacia él (más fuerte cuanto más cerca)
 * y, si te pilla, te pone a flotar en órbita alrededor de su cabeza un rato
 * antes de escupirte lejos. Hay que huir: corriendo te escapas si no estás
 * demasiado cerca. Personaje de humor.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Sin DOM: se
 * prueba en test/cabezon.test.js. Aquí se decide el arrastre y la órbita;
 * main.js mueve al jugador con lo que devuelve `update`.
 */
import * as T from 'three'
import {createPerson} from './actors.js'
import {random,mix,TAU} from './shapes.js'
import {shore,duneZ} from './geography.js'

/**
 * Gravedad: hasta dónde arrastra (m), constante de arrastre (velocidad = PULL/d,
 * m²/s, con tope `MAX`), a qué distancia te atrapa (m), cuánto dura la órbita (s),
 * su radio y altura (m), cuándo ve al jugador (m) y a qué velocidad se acerca (m/s).
 */
export const GRAVITY={reach:14,pull:30,max:6.8,capture:2.6,orbit:6,radius:2.6,height:3.4,sees:40,walk:1.3}
/** Escala de la cabeza (sobre una persona normal). */
export const HEAD=4.2
/** Zona por la que pasea: arena entre las dunas y la orilla, al este de El Péndulo. */
const ZONE={x0:40,x1:150}
const LOOK={name:'cabezon',skin:0x07070a,hair:0x07070a,shirt:0x0b0b10,shorts:0x050507,bald:true,width:1.05}

/**
 * @param {T.Object3D} scene
 * @param {{blocked:(x:number,z:number,r?:number)=>boolean}} solids
 * @returns {Function & {person:T.Group, state:object}} update(dt, time, {player, walking})
 */
export function createCabezon(scene,solids){
  const person=createPerson(29,{look:LOOK}),at=person.position,rng=random(404)
  const {neck}=person.userData
  neck.scale.setScalar(HEAD)
  // Ojos que brillan y un anillo de luz girando alrededor de la cabeza.
  const glow=new T.MeshBasicMaterial({color:0xfff2a8})
  for(const s of [-1,1]){
    const eye=new T.Mesh(new T.SphereGeometry(.017,10,8),glow)
    eye.position.set(s*.038,.105,.122);neck.add(eye)
  }
  const ring=new T.Group(),hot=new T.MeshBasicMaterial({color:0xff8a2a,transparent:true,opacity:.85}),cold=new T.MeshBasicMaterial({color:0x8a6bff,transparent:true,opacity:.6})
  ring.add(new T.Mesh(new T.TorusGeometry(.2,.006,6,48),hot),new T.Mesh(new T.TorusGeometry(.235,.004,6,48),cold))
  ring.position.set(0,.1,0);ring.rotation.x=Math.PI/2-.35
  neck.add(ring)
  at.set(80,.04,mix(duneZ(80),shore(80),.5))
  scene.add(person)
  const goal=new T.Vector3().copy(at)
  const state={mode:'pasea',orbit:0,captures:0,angle:0,pull:0}
  let wait=0

  function wander(dt){
    if(wait>0){wait-=dt;return 0}
    const d=Math.hypot(goal.x-at.x,goal.z-at.z)
    if(d<.3){
      const x=mix(ZONE.x0,ZONE.x1,rng())
      goal.set(x,0,mix(duneZ(x)+2,shore(x)-3,rng()))
      wait=2+rng()*4
      return 0
    }
    return go(goal,.8,dt)
  }
  function go(to,speed,dt){
    const a=Math.atan2(to.x-at.x,to.z-at.z),len=Math.min(speed*dt,Math.hypot(to.x-at.x,to.z-at.z))
    const x=at.x+Math.sin(a)*len,z=at.z+Math.cos(a)*len
    person.rotation.y=a
    if(solids.blocked(x,z,.4)){goal.copy(at);return 0}
    at.x=x;at.z=z
    return speed
  }

  /**
   * @param {number} dt
   * @param {number} time
   * @param {{player:{x:number,y?:number,z:number}, walking:boolean}} world
   *   walking: el jugador va a pie (en un vehículo no le afecta)
   * @returns {{pull:{vx:number,vz:number}|null, orbit:{x:number,y:number,z:number}|null,
   *   release:{vx:number,vy:number,vz:number,y:number}|null}}
   *   pull: velocidad con la que arrastra al jugador; orbit: dónde está el jugador en órbita;
   *   release: con qué velocidad y altura lo suelta
   */
  function update(dt,time,{player,walking}){
    const out={pull:null,orbit:null,release:null}
    const dx=at.x-player.x,dz=at.z-player.z,d=Math.hypot(dx,dz)
    let speed=0
    if(state.mode==='orbita'){
      // Gira alrededor de la cabeza, subiendo y bajando, hasta que lo escupe.
      state.orbit-=dt
      state.angle+=dt*TAU/2.2
      const r=GRAVITY.radius,h=GRAVITY.height+.5*Math.sin(state.angle*1.7)
      out.orbit={x:at.x+Math.sin(state.angle)*r,y:h,z:at.z+Math.cos(state.angle)*r}
      person.rotation.y=state.angle
      if(state.orbit<=0){
        state.mode='pasea'
        const t=state.angle+Math.PI/2,v=9
        out.release={vx:Math.sin(t)*v,vz:Math.cos(t)*v,vy:4,y:h}
        wait=3
      }
    }else if(walking&&d<GRAVITY.capture){
      state.mode='orbita';state.orbit=GRAVITY.orbit;state.captures++
      state.angle=Math.atan2(player.x-at.x,player.z-at.z)
    }else{
      if(walking&&d<GRAVITY.reach){
        const v=Math.min(GRAVITY.max,GRAVITY.pull/Math.max(d,.1))
        out.pull={vx:dx/d*v,vz:dz/d*v}
      }
      state.mode=walking&&d<GRAVITY.sees?'acecha':'pasea'
      speed=state.mode==='acecha'?go(player,GRAVITY.walk,dt):wander(dt)
    }
    state.pull=out.pull?Math.hypot(out.pull.vx,out.pull.vz):0
    ring.rotation.z+=dt*(1.5+state.pull)
    person.visible=d<150
    if(person.visible)person.userData.animate(time,speed,state.mode==='orbita'?'cheer':speed>.1?'walk':'idle')
    return out
  }
  update.person=person
  update.state=state
  return update
}
