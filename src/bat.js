/**
 * Armas de mano del jugador: el bate de béisbol (F) y la motosierra (G). El
 * golpe, a quién alcanza y cómo cae. Humor de dibujos animados: solo sangra
 * Darío (blood.js), y todos se levantan y siguen con lo suyo.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Sin DOM: se
 * prueba en test/bat.test.js. La caída es physics.js › tumble y los gestos,
 * las acciones 'bat' y 'saw' de actors/person.js. Darío cae por su cuenta
 * (dario.js) y decide qué le hace cada herramienta. El ruido de la motosierra
 * es sound.js › update con `saw`.
 */
import * as T from 'three'
import {tumble} from './physics.js'
import {dist} from './geography.js'
import {clamp,mix} from './shapes.js'

/**
 * Por herramienta: duración del golpe y momento del impacto, s; alcance con el
 * paso adelante incluido y distancia a la que se queda del otro, m.
 */
export const TOOLS={
  bat:{swing:.56,contact:.27,reach:2.9,stance:1.25},
  saw:{swing:.85,contact:.42,reach:2.4,stance:1.05}
}
export const REACH=TOOLS.bat.reach
/** Tiempo con la herramienta en la mano después del golpe, s. */
const HOLD=5

function makeBat(){
  const profile=[[0,-.12],[.026,-.12],[.027,-.1],[.015,-.085],[.014,.16],[.033,.42],[.036,.66],[.026,.71],[0,.715]]
  const bat=new T.Mesh(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),14),new T.MeshLambertMaterial({color:0xc98f4e}))
  const grip=new T.Mesh(new T.CylinderGeometry(.0175,.0175,.22,10),new T.MeshLambertMaterial({color:0x2a2a30}))
  bat.castShadow=true
  bat.add(grip)
  bat.visible=false
  return bat
}
/** Motosierra: carcasa naranja, empuñaduras negras y espada con cadena. Origen en la empuñadura de atrás, +Z hacia la punta. */
function makeSaw(){
  const orange=new T.MeshLambertMaterial({color:0xe8661b}),black=new T.MeshLambertMaterial({color:0x1d1d21})
  const steel=new T.MeshLambertMaterial({color:0xb9bec6}),chain=new T.MeshLambertMaterial({color:0x3a3a40})
  const part=(geo,material,x,y,z)=>{const m=new T.Mesh(geo,material);m.position.set(x,y,z);m.castShadow=true;return m}
  const saw=new T.Group()
  saw.add(
    part(new T.BoxGeometry(.028,.04,.16),black,0,0,.02), // empuñadura de atrás
    part(new T.BoxGeometry(.15,.17,.26),orange,0,.07,.2), // motor
    part(new T.BoxGeometry(.155,.05,.1),black,0,.17,.17), // tapa del filtro
    part(new T.CylinderGeometry(.045,.045,.02,14).rotateZ(Math.PI/2),black,.085,.06,.17), // arrancador
    part(new T.TorusGeometry(.075,.012,6,14,Math.PI).rotateY(Math.PI/2),black,0,.12,.3), // asa de arriba
    part(new T.BoxGeometry(.012,.058,.5),steel,0,.04,.58), // espada
    part(new T.BoxGeometry(.007,.075,.51),chain,0,.04,.58), // cadena por los cantos
    part(new T.CylinderGeometry(.037,.037,.008,14).rotateZ(Math.PI/2),chain,0,.04,.83) // punta
  )
  saw.visible=false
  return saw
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
  const bat=makeBat(),saw=makeSaw(),down=new Map(),at=player.position
  player.userData.hand.add(bat,saw)
  bat.position.set(0,-.075,.015)
  saw.position.set(0,-.07,.02)
  /** tool: la herramienta del último golpe; held: la que lleva en la mano ('' si ninguna). */
  const state={tool:'bat',held:'',low:false,swing:0,hits:0,get progress(){return state.swing>0?1-state.swing/TOOLS[state.tool].swing:0}}
  let hold=0,target=null,struck=true

  /** El más cercano, con preferencia por quien está delante. */
  function aim(){
    let best=null,least=Infinity
    for(const g of special?[...people,special.person]:people){
      if(!g.visible||down.has(g))continue
      const d=dist(at,g.position),off=Math.abs(wrap(angleTo(at,g.position)-player.rotation.y))
      if(d>TOOLS[state.tool].reach||Math.abs(g.position.y-at.y)>1||off>1.9&&d>1.5)continue
      if(d+off*.7<least){least=d+off*.7;best=g}
    }
    return best
  }
  /**
   * Empieza un golpe. Devuelve false si el anterior no ha terminado.
   * @param {'bat'|'saw'} [tool]
   */
  function swing(tool='bat'){
    if(state.swing>0)return false
    state.tool=tool
    state.swing=TOOLS[tool].swing
    hold=HOLD
    struck=false
    target=aim()
    state.low=target!==null&&target.rotation.x<-1 // a quien está en el suelo se le da hacia abajo
    sound(tool==='saw'?'saw':'swing')
    return true
  }
  /** Tumba a alguien empujándolo desde `source` (el jugador, o el coche que lo atropella). */
  function knock(g,source=at){
    const a=angleTo(source,g.position),from=g.position.clone()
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
    state.held=hold>0?state.tool:''
    bat.visible=state.held==='bat'
    saw.visible=state.held==='saw'
    const {swing:SWING,contact:CONTACT,stance:STANCE}=TOOLS[state.tool]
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
          const hurt=target===special?.person?special.strike(at,state.tool):(knock(target),true)
          if(hurt){state.hits++;sound(state.tool==='saw'?'tajo':'bat')}
        }
      }
    }
    // Colgando apunta hacia delante; en el golpe prolonga el antebrazo.
    const k=state.swing>0?clamp(Math.min(state.progress,1-state.progress)*6,0,1):0
    bat.rotation.x=mix(1.95,2.7,k)
    // La motosierra, con la espada hacia delante; vibra mientras está en marcha.
    saw.rotation.set(mix(.8,1.25,k)+.025*Math.sin(time*83),.018*Math.sin(time*61),0)
    for(const [g,v] of down)fall(g,v,dt,time)
  }
  return {state,swing,restore,update,knock,bat,saw,isDown:g=>down.has(g)}
}
