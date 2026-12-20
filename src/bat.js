/**
 * Bate de béisbol: golpe del jugador, a quién alcanza y cómo cae. Humor de
 * dibujos animados: solo sangra Darío (blood.js), y todos se levantan y siguen con lo suyo.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Sin DOM: se
 * prueba en test/bat.test.js. La caída es physics.js › tumble y el gesto,
 * la acción 'bat' de actors/person.js. Darío cae por su cuenta (dario.js).
 */
import * as T from 'three'
import {tumble} from './physics.js'
import {dist} from './geography.js'
import {clamp,mix} from './shapes.js'

/** Duración del golpe, momento del impacto y tiempo con el bate en la mano después, s. */
const SWING=.56, CONTACT=.27, HOLD=5
/** Alcance con el paso adelante incluido, y distancia a la que se queda del otro, m. */
export const REACH=2.9
const STANCE=1.25

function makeBat(){
  const profile=[[0,-.12],[.026,-.12],[.027,-.1],[.015,-.085],[.014,.16],[.033,.42],[.036,.66],[.026,.71],[0,.715]]
  const bat=new T.Mesh(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),14),new T.MeshLambertMaterial({color:0xc98f4e}))
  const grip=new T.Mesh(new T.CylinderGeometry(.0175,.0175,.22,10),new T.MeshLambertMaterial({color:0x2a2a30}))
  bat.castShadow=true
  bat.add(grip)
  bat.visible=false
  return bat
}
const angleTo=(from,to)=>Math.atan2(to.x-from.x,to.z-from.z)
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))

/**
 * @param {T.Group} player
 * @param {{people:T.Group[], solids:{blocked:Function}, sound:(name:string)=>void,
 *   special?:{person:T.Group, strike:(from:T.Vector3)=>boolean}}} world
 *   special: quien decide por sí mismo cómo reacciona (Darío)
 */
export function createBat(player,{people,solids,sound,special}){
  const bat=makeBat(),down=new Map(),at=player.position
  player.userData.hand.add(bat)
  bat.position.set(0,-.075,.015)
  const state={low:false,swing:0,hits:0,get progress(){return state.swing>0?1-state.swing/SWING:0}}
  let hold=0,target=null,struck=true

  /** El más cercano, con preferencia por quien está delante. */
  function aim(){
    let best=null,least=Infinity
    for(const g of special?[...people,special.person]:people){
      if(!g.visible||down.has(g))continue
      const d=dist(at,g.position),off=Math.abs(wrap(angleTo(at,g.position)-player.rotation.y))
      if(d>REACH||Math.abs(g.position.y-at.y)>1||off>1.9&&d>1.5)continue
      if(d+off*.7<least){least=d+off*.7;best=g}
    }
    return best
  }
  /** Empieza un golpe. Devuelve false si el anterior no ha terminado. */
  function swing(){
    if(state.swing>0)return false
    state.swing=SWING
    hold=HOLD
    struck=false
    target=aim()
    state.low=target!==null&&target.rotation.x<-1 // a quien está en el suelo se le da hacia abajo
    sound('swing')
    return true
  }
  function knock(g){
    const a=angleTo(at,g.position),from=g.position.clone()
    let far=1.9
    while(far>0&&solids.blocked(from.x+Math.sin(a)*far,from.z+Math.cos(a)*far,.3))far-=.3
    far=Math.max(0,far)
    const rest=new T.Vector3(from.x+Math.sin(a)*far,from.y,from.z+Math.cos(a)*far)
    // Mientras dura, life.js sigue moviéndolo en su sitio («base») y aquí se dibuja la caída.
    down.set(g,{t:0,from,rest,yaw:a+Math.PI,back:0,base:from.clone(),turn:g.rotation.clone(),animate:g.userData.animate})
    g.userData.animate=()=>{}
  }
  function release(g,v){
    g.position.copy(v.base);g.rotation.copy(v.turn)
    g.userData.animate=v.animate
    down.delete(g)
  }
  /** Antes de life.js: devuelve a cada uno a su sitio para que siga su camino. */
  function restore(){
    for(const [g,v] of down){g.position.copy(v.base);g.rotation.copy(v.turn)}
  }
  function fall(g,v,dt,time){
    v.base.copy(g.position);v.turn.copy(g.rotation)
    v.t+=dt
    const pose=tumble(v.t)
    if(!pose.done){
      g.position.lerpVectors(v.from,v.rest,pose.slide)
      g.position.y+=pose.lift
      g.rotation.set(pose.tilt,v.yaw,0,'YXZ')
      v.animate(time,0,pose.flying?'jump':'idle')
      return
    }
    // De pie otra vez: vuelve a su camino, corriendo si se ha quedado atrás.
    const away=dist(v.rest,v.base)
    if(away<.15||away>30)return release(g,v)
    const speed=away>3?4.5:1.5
    v.back=Math.min(1,v.back+dt*speed/away)
    if(v.back>=1)return release(g,v)
    g.position.lerpVectors(v.rest,v.base,v.back)
    g.rotation.set(0,angleTo(v.rest,v.base),0)
    v.animate(time,speed,away>3?'run':'walk')
  }
  /**
   * Después de life.js y de Darío.
   * @param {(x:number,z:number)=>boolean} canMove si el jugador puede pisar ahí
   */
  function update(dt,time,canMove){
    hold-=dt
    bat.visible=hold>0
    if(state.swing>0){
      const before=state.swing
      state.swing=Math.max(0,state.swing-dt)
      const spent=SWING-state.swing
      if(target&&!struck){
        const a=angleTo(at,target.position),gap=dist(at,target.position)-STANCE
        player.rotation.y+=wrap(a-player.rotation.y)*(1-Math.exp(-22*dt))
        if(gap>0){
          const step=gap*Math.min(1,dt/Math.max(dt,CONTACT-(SWING-before)))
          const x=at.x+Math.sin(a)*step,z=at.z+Math.cos(a)*step
          if(canMove(x,z)){at.x=x;at.z=z}
        }
      }
      if(!struck&&spent>=CONTACT){
        struck=true
        if(target&&dist(at,target.position)<STANCE+.75){
          const hurt=target===special?.person?special.strike(at):(knock(target),true)
          if(hurt){state.hits++;sound('bat')}
        }
      }
    }
    // Colgando apunta hacia delante; en el golpe prolonga el antebrazo.
    const k=state.swing>0?clamp(Math.min(state.progress,1-state.progress)*6,0,1):0
    bat.rotation.x=mix(1.95,2.7,k)
    for(const [g,v] of down)fall(g,v,dt,time)
  }
  return {state,swing,restore,update,bat,isDown:g=>down.has(g)}
}
