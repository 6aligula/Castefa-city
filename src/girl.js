/**
 * La chica con la que juega Darío en la escena «chica» (dario.js): una mujer
 * adulta, de unos treinta, en biquini. Se pasa el balón con él por encima de
 * la red y, cuando él se va a hablar con el jugador, se sienta en la arena a
 * descansar. No habla: el que habla es Darío.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Sin DOM: se
 * prueba en test/dario.test.js. Dónde juega cada uno lo decide dario.js.
 */
import * as T from 'three'
import {createPerson} from './actors.js'
import {dist} from './geography.js'

/** Semilla 10: constitución estrecha, coleta y biquini (actors/person.js y body.js). */
const SEED=10
const LOOK={name:'chica',skin:0xc98a5e,hair:0x4a2a1a,shirt:0xe0457b,shorts:0xe0457b,width:.9}
/** Vuelo del balón de uno a otro, s, y altura que gana por encima de las manos, m. */
export const FLIGHT=1.45
const ARC=3.4, WALK=1.3

function makeBall(){
  const g=new T.Mesh(new T.SphereGeometry(.144,18,12),new T.MeshLambertMaterial({color:0xfff3d6}))
  g.castShadow=true
  g.visible=false
  return g
}
const face=(g,to)=>{g.rotation.y=Math.atan2(to.x-g.position.x,to.z-g.position.z)}

/**
 * @param {T.Scene} scene
 * @returns {{person:T.Group, ball:T.Mesh, state:{mode:string,touches:number},
 *   play:(spot:{x:number,z:number})=>void, rest:(seat:{x:number,z:number})=>void, hide:()=>void,
 *   update:(dt:number,time:number,partner:T.Group|null)=>(''|'dario'|'chica')}}
 *   update devuelve quién acaba de tocar el balón en este fotograma
 */
export function createGirl(scene){
  const person=createPerson(SEED,{swim:true,look:LOOK}),ball=makeBall(),at=person.position
  person.visible=false
  scene.add(person,ball)
  /** mode: 'fuera' (no está), 'va' (a su sitio), 'juega' o 'sentada' (también yendo a sentarse). */
  const state={mode:'fuera',touches:0}
  const spot=new T.Vector3(),seat=new T.Vector3()
  let flight=null,hit=0,seated=false

  /** Camina hacia un punto. Devuelve true al llegar. */
  function walk(to,dt,time){
    const d=dist(at,to)
    if(d<.08)return true
    const step=Math.min(d,WALK*dt)
    face(person,to)
    at.x+=(to.x-at.x)/d*step;at.z+=(to.z-at.z)/d*step
    person.userData.animate(time,WALK,'walk')
    return false
  }
  return {
    person,ball,state,
    /** Aparece (o vuelve) y va a su sitio del peloteo. */
    play(to){
      spot.set(to.x,.012,to.z)
      if(state.mode==='fuera'){at.copy(spot);person.rotation.set(0,0,0)}
      state.mode='va'
      seated=false
      flight=null;ball.visible=false
    },
    /** Deja de jugar y se sienta en la arena. */
    rest(to){
      if(state.mode==='fuera')return
      seat.set(to.x,.012,to.z)
      state.mode='sentada'
      flight=null;ball.visible=false
    },
    hide(){state.mode='fuera';person.visible=false;flight=null;ball.visible=false},
    update(dt,time,partner){
      if(state.mode==='fuera')return ''
      person.visible=true
      hit-=dt
      if(state.mode==='sentada'){
        if(!seated&&walk(seat,dt,time))seated=true
        if(seated){
          at.y=.012
          if(partner)face(person,partner.position)
          person.userData.animate(time,0,'sit')
        }
        return ''
      }
      if(state.mode==='va'){
        if(walk(spot,dt,time))state.mode='juega'
        return ''
      }
      // Peloteo: el balón va y viene en parábola de manos a manos.
      if(!partner){person.userData.animate(time,0,'idle');return ''}
      face(person,partner.position)
      let touched=''
      if(!flight){flight={t:0,toHer:true};hit=0}
      flight.t+=dt/FLIGHT
      if(flight.t>=1){
        touched=flight.toHer?'chica':'dario'
        state.touches++
        if(flight.toHer)hit=.32
        flight={t:flight.t-1,toHer:!flight.toHer}
      }
      const her=new T.Vector3(at.x,1.95,at.z),him=new T.Vector3(partner.position.x,1.95,partner.position.z)
      const [a,b]=flight.toHer?[him,her]:[her,him]
      ball.position.lerpVectors(a,b,flight.t)
      ball.position.y+=4*ARC*flight.t*(1-flight.t)
      ball.rotation.x+=dt*6
      ball.visible=true
      person.userData.animate(time,0,hit>0?'hit':'idle')
      return touched
    }
  }
}
