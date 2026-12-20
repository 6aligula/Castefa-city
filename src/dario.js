/**
 * Darío: un argentino flaco de cincuenta y pico que vive en las pistas de
 * vóley. Se acerca a quien llega, pide el balón, se felicita en tercera
 * persona y comenta los partidos. Personaje de humor.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Aquí va el
 * comportamiento (sin DOM, se prueba en test/dario.test.js); el bocadillo y la
 * voz están en speech.js.
 */
import * as T from 'three'
import {createPerson} from './actors.js'
import {random,mix,clamp,TAU} from './shapes.js'
import {courts,nearestCourt,dist,shore} from './geography.js'

/** Lo que dice en cada situación. Voseo rioplatense. */
export const PHRASES={
  espera:['¡Mirá a esos, che! Unos muertos de hambre.','¡Bien, Darío! Qué presencia, papá.','Sin Darío esto no es vóley, es gimnasia.','¿Nadie se la pasa a Darío? No te la puedo creer.'],
  saludo:['¡Eh, vos, che! Ya llegó Darío. Ahora sí hay partido.','¿Buscás pareja, flaco? Darío está libre. Por ahora.','¡Tranqui, che, que ya está acá Darío!'],
  pide:['¡Pasámela, che!','¡Pásamela, pásamela!','¡Acá, acá! ¡Dásela a Darío!','Dale, boludo, que Darío está solo. ¡Pasámela!','¿Y? ¿Me la pasás o te la llevás a tu casa?'],
  ego:['¡Bien, Darío!','¡Qué bien jugás, Darío! Un animal.','Darío no falla, viste. Falla la arena.','Cincuenta y pico, che, y mirá qué lomo.','A Darío lo quiso Boca. Darío dijo que no.','Grande, Darío. Un fenómeno.'],
  insulto:['¡Muerto de hambre!','Así no se puede, che. ¡Muerto de hambre!','Con este nivel, Darío se aburre, viste.','Darío te lo perdona, pibe. Esta vez.'],
  buena:['¡Bien, Darío! ¡Qué toque, papá!','¿Viste eso, pibe? Eso es Darío.','¡Golazo de Darío! Bueno, de vóley.','¡Bien, Darío! Dale, otra. ¡Pasámela!'],
  mala:['¿Eso es un pase, che? ¡Muerto de hambre!','¡Me la tiraste a los pies, muerto de hambre!','Darío llegó. La que no llegó fue la pelota.'],
  partido:['Jugá tranquilo, pibe, que Darío te dirige.','Mirá y aprendé. Bueno, jugá, que Darío mira.'],
  punto:['¡Bien, Darío! Eso te lo enseñé yo.','¡Punto de Darío, che!','¡Qué bien dirigís, Darío!'],
  fallo:['¡Muerto de hambre!','Esa Darío la levantaba dormido, viste.','¡Pero corré, che, muerto de hambre!'],
  ganado:['¡Ganó Darío, papá! Vos también ayudaste.'],
  perdido:['Perdiste vos, pibe. Darío no perdió nunca.'],
  adios:['¿Ya te vas, che? ¡Muerto de hambre!','Andá, andá. La cancha es de Darío.']
}
/** Orden de la charla junto al jugador. */
const CHAT=['pide','ego','pide','insulto','ego','pide','insulto']
/** Distancias a la pista más cercana, m: cuándo viene y cuándo se da por vencido. */
export const COMES=20, GIVES_UP=29
const HOME={x:-15,z:31.8}
const LOOK={name:'dario',skin:0xa8633c,hair:0x3d312b,shirt:0xffd21f,shorts:0x2b5590,width:.79,hat:true,gesture:true}

function makeBall(){
  const g=new T.Mesh(new T.SphereGeometry(.144,18,12),new T.MeshLambertMaterial({color:0xffcb35}))
  g.castShadow=true
  g.visible=false
  return g
}

/** Gorro de punto gris acanalado, caído por detrás. Coordenadas del hueso de la cabeza. */
function makeBeanie(){
  const n=120,rows=14,pos=[],col=[],idx=[],light=new T.Color(0x9aa1ab),dark=new T.Color(0x565d68),tint=new T.Color()
  for(let k=0;k<=rows;k++)for(let j=0;j<=n;j++){
    const a=j/n*TAU,f=k/rows*Math.PI/2,c=Math.cos(a)
    const rim=.086+.05*c,rib=Math.sin(a*30),r=Math.pow(Math.max(0,Math.cos(f)),.5)*(1+.05*Math.sin(f*2))+.012*rib
    pos.push(Math.sin(a)*.094*r,rim+(.232-rim)*Math.sin(f),.006+c*.113*r-.03*Math.sin(f))
    tint.lerpColors(dark,light,.5+.5*rib)
    if(k<2)tint.multiplyScalar(.82)
    col.push(tint.r,tint.g,tint.b)
    if(k&&j){const i=k*(n+1)+j;idx.push(i-n-2,i-n-1,i,i-n-2,i,i-1)}
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const hat=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  hat.castShadow=true
  return hat
}
/** Estampado de socorrista, curvado sobre el pecho (a=0) o la espalda (a=π). */
function makePrint(a){
  if(typeof document==='undefined')return new T.Group()
  const c=document.createElement('canvas')
  c.width=512;c.height=256
  const x=c.getContext('2d')
  x.fillStyle='#d3221f'
  x.fillRect(228,8,56,136);x.fillRect(188,48,136,56)
  x.font='800 78px Barlow, sans-serif';x.textAlign='center'
  x.fillText('SOCORRISTA',256,228,500)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  const geo=new T.PlaneGeometry(1,1,16,4),p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)*1.5+a
    p.setXYZ(i,Math.sin(u)*.192,.335+p.getY(i)*.14,Math.cos(u)*.146-.004)
  }
  geo.computeVertexNormals()
  return new T.Mesh(geo,new T.MeshLambertMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
}

/**
 * Crea a Darío en la playa.
 * @param {T.Scene} scene
 * @param {{blocked:Function}} solids
 * @returns {{update:Function, pass:()=>boolean, state:object, person:T.Group}}
 */
export function createDario(scene,solids){
  const person=createPerson(7,{look:LOOK}),ball=makeBall(),at=person.position,rng=random(1986)
  person.userData.neck.add(makeBeanie())
  person.userData.back.add(makePrint(0),makePrint(Math.PI))
  at.set(HOME.x,.012,HOME.z)
  person.rotation.y=1.2
  scene.add(person,ball)
  const state={mode:'espera',phrase:'',topic:'',said:0,left:0,canPass:false,throwing:0,passes:0}
  const last={},goal=new T.Vector3(HOME.x,0,HOME.z)
  let wait=4,chat=0,cheer=0,hit=0,toss=null,playing=false,score=0,opponent=0

  function say(topic){
    const list=PHRASES[topic]
    let i=Math.floor(rng()*list.length)
    if(i===last[topic])i=(i+1)%list.length
    last[topic]=i
    state.phrase=list[i]
    state.topic=topic
    state.said++
    state.left=1.7+state.phrase.length*.055
    wait=state.left+1.1+rng()*1.6
    cheer=['ego','buena','punto','ganado'].includes(topic)?1.3:0
  }
  const turn=(a,k)=>person.rotation.y+=Math.atan2(Math.sin(a-person.rotation.y),Math.cos(a-person.rotation.y))*k

  /** Si hay una red en medio, primero va a la punta del poste más cercano. */
  function route(){
    for(const c of courts){
      const from=at.x-c.x,to=goal.x-c.x
      if(from*to>=0||Math.abs(from)>13)continue
      const z=mix(at.z,goal.z,from/(from-to))-c.z
      if(Math.abs(z)<5.2)return {x:c.x-Math.sign(from)*.3,z:c.z+(z<0?-5.8:5.8)}
    }
    return goal
  }
  /** Camina hacia el objetivo rodeando obstáculos. Devuelve la velocidad. */
  function go(dt,speed){
    const to=route(),dx=to.x-at.x,dz=to.z-at.z,d=Math.hypot(dx,dz)
    if(d<.12)return 0
    const step=Math.min(d,speed*dt),a=Math.atan2(dx,dz)
    for(const bend of [0,.6,-.6,1.2,-1.2,1.75,-1.75]){
      const x=at.x+Math.sin(a+bend)*step,z=at.z+Math.cos(a+bend)*step
      if(solids.blocked(x,z,.28)||z>shore(x)-.4)continue
      at.x=x;at.z=z
      turn(a+bend,1-Math.exp(-11*dt))
      return step/dt
    }
    return 0
  }
  const homeward=()=>goal.set(HOME.x,0,HOME.z)

  /** El jugador le pasa el balón. Uno de cada tres pases lo falla él, y la culpa es tuya. */
  function pass(){
    if(!state.canPass)return false
    state.canPass=false
    state.throwing=.32
    state.passes++
    toss={back:false,t:0,time:.85,good:state.passes%3!==0,from:null}
    return true
  }
  function flyBall(dt,player){
    if(!toss)return
    const mine=new T.Vector3(player.x,player.y+1.75,player.z),his=new T.Vector3(at.x,2,at.z)
    if(toss.drop){
      // La arena se traga el bote.
      toss.drop-=dt
      ball.position.y=Math.max(.15,ball.position.y-6*dt)
      if(toss.drop<=0){toss=null;ball.visible=false}
      return
    }
    toss.from??=mine
    toss.t=Math.min(1,toss.t+dt/toss.time)
    const to=toss.back?mine:his
    ball.visible=true
    ball.position.lerpVectors(toss.from,to,toss.t)
    ball.position.y+=4*1.15*toss.t*(1-toss.t)
    ball.rotation.x+=dt*7
    if(!toss.back&&toss.good&&toss.t>.88&&hit<=0)hit=.32
    if(toss.t<1)return
    if(toss.back){toss=null;ball.visible=false}
    else if(toss.good){toss={back:true,t:0,time:.95,from:ball.position.clone()};say('buena')}
    else{toss.drop=1.6;say('mala')}
  }

  /**
   * @param {number} dt segundos
   * @param {{time:number, player:T.Vector3, yaw:number, driving:boolean,
   *   match:{active:boolean,score:number,opponent:number,finished:boolean}, court:{x:number,z:number}}} world
   */
  function update(dt,{time,player,yaw,driving,match,court}){
    state.left=Math.max(0,state.left-dt)
    state.throwing=Math.max(0,state.throwing-dt)
    wait-=dt;cheer-=dt;hit-=dt
    let speed=0
    const away=dist(player,at)
    if(match.active){
      if(!playing){
        // Entrenador de banda, dentro de plano también en un móvil vertical.
        playing=true
        state.mode='partido'
        toss=null;ball.visible=false
        score=opponent=0
        at.x=court.x+1.5;at.z=court.z+5.3
        say('partido')
      }
      if(match.score+match.opponent<score+opponent)score=opponent=0
      if(match.score>score)say(match.finished?'ganado':'punto')
      else if(match.opponent>opponent)say(match.finished?'perdido':'fallo')
      else if(wait<-5)say(rng()<.5?'pide':'ego')
      score=match.score;opponent=match.opponent
      turn(Math.atan2(player.x-at.x,player.z-at.z),1-Math.exp(-6*dt))
    }else{
      if(playing){playing=false;state.mode='viene';homeward()}
      const d=dist(player,nearestCourt(player)),near=!driving&&d<(state.mode==='charla'||state.mode==='viene'?GIVES_UP:COMES)
      if(away>70&&state.mode!=='espera'){
        state.mode='espera'
        at.x=HOME.x;at.z=HOME.z
        toss=null;ball.visible=false
      }
      if(near&&(state.mode==='espera'||state.mode==='vuelve'))state.mode='viene'
      if(!near&&(state.mode==='viene'||state.mode==='charla')){
        if(state.mode==='charla')say('adios')
        state.mode='vuelve'
        homeward()
      }
      if(state.mode==='viene'||state.mode==='charla'){
        // Se planta delante y a un lado, donde la cámara siempre lo ve.
        const x=player.x+Math.sin(yaw)*2-Math.cos(yaw)*1.05,z=player.z+Math.cos(yaw)*2+Math.sin(yaw)*1.05
        if(state.mode==='viene'||Math.hypot(goal.x-x,goal.z-z)>1.1)goal.set(x,0,z)
        speed=go(dt,clamp(away*1.1,2.2,6.6))
        if(state.mode==='viene'&&away<3.4){state.mode='charla';say('saludo')}
        else if(state.mode==='charla'&&wait<=0&&!toss)say(CHAT[chat++%CHAT.length])
      }else if(state.mode==='vuelve'){
        speed=go(dt,1.7)
        if(!speed)state.mode='espera'
      }else if(wait<=0&&away<34)say('espera')
      // Se aparta si el jugador le pasa por encima.
      if(away<.75){
        const a=away>.01?Math.atan2(at.x-player.x,at.z-player.z):yaw+1.5,x=player.x+Math.sin(a)*.75,z=player.z+Math.cos(a)*.75
        if(!solids.blocked(x,z,.28)){at.x=x;at.z=z}
      }
      if(!speed&&state.mode!=='vuelve'&&away<34)turn(Math.atan2(player.x-at.x,player.z-at.z),1-Math.exp(-7*dt))
      flyBall(dt,player)
    }
    state.canPass=state.mode==='charla'&&!toss&&away<6
    person.visible=away<112
    if(person.visible)person.userData.animate(time,speed,hit>0?'hit':speed>3?'run':speed>.1?'walk':cheer>0?'cheer':'idle')
  }
  return {update,pass,state,person}
}
