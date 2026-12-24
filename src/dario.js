/**
 * Darío: un argentino flaco de cincuenta y pico que vive en las pistas de
 * vóley. Se acerca a quien llega, pide el balón, se felicita en tercera
 * persona y comenta los partidos. Personaje de humor.
 *
 * Dos escenas (F-DAR-08), elegidas al llegar: «espera», solo junto a las
 * pistas, y «chica», peloteando con una chica (girl.js) a la que le dice cosas
 * bonitas; al ver al jugador se luce, y al terminar va a contarle por lo bajo,
 * como un baboso, lo que piensa de ella.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Aquí va el
 * comportamiento (sin DOM, se prueba en test/dario.test.js); el bocadillo y la
 * voz están en speech.js.
 */
import * as T from 'three'
import {createPerson} from './actors.js'
import {random,mix,clamp,TAU} from './shapes.js'
import {tumble,TUMBLE} from './physics.js'
import {createBlood} from './blood.js'
import {createGirl} from './girl.js'
import {courts,nearestCourt,dist,shore} from './geography.js'

/** Lo que dice en cada situación. Voseo rioplatense. */
export const PHRASES={
  espera:['¡Mirá a esos, che! Unos muertos de hambre.','¡Bien, Darío! Qué presencia, papá.','Sin Darío esto no es vóley, es gimnasia.','¿Nadie se la pasa a Darío? No te la puedo creer.'],
  saludo:['¡Eh, vos, che! Ya llegó Darío. Ahora sí hay partido.','¿Buscás pareja, flaco? Darío está libre. Por ahora.','¡Tranqui, che, que ya está acá Darío!'],
  pide:['¡Pasámela, che!','¡Pásamela, pásamela!','¡Acá, acá! ¡Dásela a Darío!','Dale, boludo, que Darío está solo. ¡Pasámela!','¿Y? ¿Me la pasás o te la llevás a tu casa?'],
  ego:['¡Bien, Darío!','¡Qué bien jugás, Darío! Un animal.','Darío no falla, viste. Falla la arena.','Cincuenta y pico, che, y mirá qué lomo.','A Darío lo quiso Boca. Darío dijo que no.','Grande, Darío. Un fenómeno.',
    '¡Yo soy el mejor de la playa, che!','¡Qué bien, Daríooo!','El mejor de la playa. ¿De cuál? De todas, papá.','A esta playa le van a poner mi nombre, viste.','No es arrogancia, pibe. Es información.','¡Daríooo, Daríooo! ¿Escuchás? Es la hinchada.'],
  saque:['¿Viste este saque? ¡Qué bien, Daríooo!','¡Mirá qué saque, papá! El mejor de la playa.','¿Viste ese saque? No, claro. Iba muy rápido.'],
  insulto:['¡Muerto de hambre!','Así no se puede, che. ¡Muerto de hambre!','Con este nivel, Darío se aburre, viste.','Darío te lo perdona, pibe. Esta vez.',
    '¡Sos de madera, pibe! Te riegan y crecés.','¡Tenés dos ladrillos en las manos, boludo!','¡Jugás peor que mi abuela, y está muerta!','¡Qué pecho frío, che! Ni al sol te calentás.',
    '¡Saltás menos que una baldosa, pelotudo!','La red tiene más reflejos que vos, salame.','¡Sos un queso! Con vos hacemos una picada.',
    'Darío con una mano y un mate te gana, gil.','Vos jugás al vóley. Darío ES el vóley, nabo.','Con Darío soñás. Con vos, pesadillas, che.','Maradona del vóley me dicen. A vos, nada.'],
  golpe:['¡Vos pegás como una nena!','¿Eso es un golpe? ¡Así rematás, muerto!','¡Ni con un bate le pegás bien, pelotudo!','¡Pegás como sacás: para el orto!','¡La concha de la lora! ¡Y sigo siendo mejor!',
    'Darío sangra, pero no pierde, forro.','¡Dale, otra! Mi vieja pega más fuerte, gil.','¿Eso fue un batazo o una caricia, bombón?','¡Mi sobrina de cinco pega más fuerte, che!','¡Uy, qué miedo! Me despeinaste el gorro, nena.'],
  brazo:['¡Me arrancaste el brazo, pelotudo! Con uno te gano igual.','Es solo un brazo, che. Darío juega con la cabeza.','¡Uy, se me cayó el brazo! Igual soy el mejor de la playa.','¿Y ahora quién me pasa la pelota, muerto de hambre?'],
  buena:['¡Bien, Darío! ¡Qué toque, papá!','¿Viste eso, pibe? Eso es Darío.','¡Golazo de Darío! Bueno, de vóley.','¡Bien, Darío! Dale, otra. ¡Pasámela!'],
  mala:['¿Eso es un pase, che? ¡Muerto de hambre!','¡Me la tiraste a los pies, muerto de hambre!','Darío llegó. La que no llegó fue la pelota.'],
  partido:['Jugá tranquilo, pibe, que Darío te dirige.','Mirá y aprendé. Bueno, jugá, que Darío mira.'],
  punto:['¡Bien, Darío! Eso te lo enseñé yo.','¡Punto de Darío, che!','¡Qué bien dirigís, Darío!'],
  fallo:['¡Muerto de hambre!','Esa Darío la levantaba dormido, viste.','¡Pero corré, che, muerto de hambre!'],
  ganado:['¡Ganó Darío, papá! Vos también ayudaste.'],
  perdido:['Perdiste vos, pibe. Darío no perdió nunca.'],
  adios:['¿Ya te vas, che? ¡Muerto de hambre!','Andá, andá. La cancha es de Darío.'],
  // Escena «chica»: a ella, dulce; delante del jugador, chulo; al jugador, en voz baja.
  piropo:['¡Qué linda recepción, mi amor! Manos de seda.','Jugás precioso, linda. Como una gacela, viste.','Con vos hasta la arena brilla más, princesa.','¡Divina! Esa te salió perfecta, corazón.'],
  lucirse:['¿Viste, mi amor? Hay público. Normal: juega Darío.','Mirá cómo la paro, linda. El de allá, que tome nota.','Eh, vos, mirá y aprendé. ¿Viste, princesa? Un fenómeno.','Tranqui, linda: ese flaco no juega ni a las bolitas.','Fijate, corazón: el mejor de la playa. Y es tuyo.'],
  susurro:['¿Viste cómo tiene el ojete esta piba? No mires, ¿eh?','Shh... ¿Viste qué lomo? Esta noche cae, viste.','Entre nos: con esa bikini Darío no se concentra.','Despacito, che... ¿Viste cómo me mira? Está loca.','No digas nada, pero esta piba me tiene a mil.','Acercate... ¿Viste ese culito? Lo vio Darío primero.']
}
/**
 * Audio grabado de cada frase (ElevenLabs, voz arrogante): public/media/voces/dario/dario_<tema>_<n>.mp3,
 * con n desde 1 en el orden de PHRASES. Si cambias o añades una frase, regenera su audio
 * (skill .claude/skills/elevenlabs-voces).
 * @param {string} topic @param {number} i índice en PHRASES[topic]
 */
export const clipFor=(topic,i)=>`voces/dario/dario_${topic}_${i+1}.mp3`
/** Orden de la charla junto al jugador. */
const CHAT=['pide','ego','insulto','saque','ego','insulto','pide','saque','insulto','ego']
/** Con cada batazo insulta más y calla menos, hasta este nivel. */
const RAGE=8
/** Batazos que aguanta entero: con cada uno de más pierde un brazo (blood.js › sever), hasta quedarse sin ninguno. */
export const MAIMS=3
/** Pinchazos de punzón que lo matan (el mismo número que en bat.js › STABS). */
export const DARIO_STABS=5
/** Muerto, revive en su sitio cuando el jugador se aleja tanto, m. */
const REVIVES=70
/** Distancias a la pista más cercana, m: cuándo viene y cuándo se da por vencido. */
export const COMES=20, GIVES_UP=29
const HOME={x:-15,z:31.8}
/** Escena «chica»: dónde pelotean, uno a cada lado de la red de la primera pista, y dónde se sienta ella. */
const RALLY=courts[0]
const DARIO_SPOT={x:RALLY.x+3.8,z:RALLY.z+.6},GIRL_SPOT={x:RALLY.x-3.8,z:RALLY.z-.4},SEAT={x:RALLY.x+1.8,z:RALLY.z+6.6}
/** Frases con las que se luce delante del jugador antes de dejar el peloteo. */
export const SHOWS=3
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
 * @param {{pickScene?:()=>('espera'|'chica')}} [options] qué escena toca al llegar
 *   (al empezar y cada vez que el jugador vuelve de lejos); por defecto, «espera»
 * @returns {{update:Function, pass:()=>boolean, strike:(from:{x:number,z:number},tool?:'bat'|'saw')=>boolean, state:object, person:T.Group}}
 */
export function createDario(scene,solids,{pickScene=()=>'espera'}={}){
  const person=createPerson(7,{look:LOOK}),blood=createBlood(scene,person),ball=makeBall(),at=person.position,rng=random(1986)
  person.userData.neck.add(makeBeanie())
  person.userData.back.add(makePrint(0),makePrint(Math.PI))
  person.rotation.y=1.2
  scene.add(person,ball)
  const girl=createGirl(scene)
  const state={scene:'espera',whisper:false,mode:'espera',phrase:'',clip:'',topic:'',said:0,left:0,canPass:false,throwing:0,passes:0,hits:0,rage:0,down:false,lost:0,stabs:0,dead:false}
  const last={},goal=new T.Vector3(HOME.x,0,HOME.z)
  let wait=4,chat=0,cheer=0,hit=0,toss=null,fall=null,playing=false,score=0,opponent=0,regroup=false,shows=0,gone=false

  function say(topic){
    const list=PHRASES[topic]
    let i=Math.floor(rng()*list.length)
    if(i===last[topic])i=(i+1)%list.length
    last[topic]=i
    state.phrase=list[i]
    state.clip=clipFor(topic,i)
    state.topic=topic
    state.whisper=topic==='susurro'
    state.said++
    state.left=1.7+state.phrase.length*.055
    wait=state.left+(1.1+rng()*1.6)/(1+state.rage*.8)
    if(topic==='saque')hit=.6 // lo enseña, sin balón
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
  const home=()=>state.scene==='chica'?DARIO_SPOT:HOME
  const homeward=()=>goal.set(home().x,0,home().z)
  const rallying=()=>state.mode==='juega'||state.mode==='lucirse'
  /** Monta una escena: Darío en su sitio y, en «chica», ella en el suyo. */
  function setScene(name){
    state.scene=name
    state.mode=name==='chica'?'juega':'espera'
    toss=null;ball.visible=false
    at.set(home().x,.012,home().z)
    goal.set(at.x,0,at.z)
    girl.hide()
    if(name==='chica')girl.play(GIRL_SPOT)
  }
  setScene(pickScene())

  /** El jugador le pasa el balón. Uno de cada tres pases lo falla él, y la culpa es tuya. */
  function pass(){
    if(!state.canPass)return false
    state.canPass=false
    state.throwing=.32
    state.passes++
    toss={back:false,t:0,time:.85,good:state.passes%3!==0,from:null}
    return true
  }
  /**
   * Batazo: cae de espaldas, protesta desde el suelo y se levanta más enfadado.
   * En el suelo también se le puede dar. Es inmortal: siempre vuelve a levantarse,
   * aunque a partir del cuarto batazo vaya perdiendo los brazos. La motosierra
   * le arranca uno en cada tajo, desde el primero.
   * El punzón no lo tumba: sangra y protesta, y al quinto pinchazo se muere
   * (DARIO_STABS). Muerto se queda tirado y callado hasta que el jugador se va lejos.
   * @param {{x:number,z:number}} from desde dónde le dan
   * @param {'bat'|'saw'|'awl'} [tool]
   */
  function strike(from,tool='bat'){
    if(state.dead)return false
    const lying=fall&&fall.t>TUMBLE.flight+.1&&fall.t<TUMBLE.lying
    if(fall&&!lying||playing)return false
    const a=Math.atan2(at.x-from.x,at.z-from.z)
    if(rallying())girl.rest(SEAT) // se acabó el peloteo
    blood.hit(a)
    state.hits++
    if(tool==='awl'){
      state.stabs++
      state.rage=Math.min(RAGE,state.rage+1)
      if(state.stabs<DARIO_STABS){
        if(!lying){hit=.32;say('golpe')}
        else{fall.jolt=1;puddle()}
        return true
      }
      // Quinto pinchazo: se muere.
      state.dead=true
      state.phrase='';state.clip='';state.topic='';state.left=0
      if(lying){fall.dead=true;fall.said=true;puddle();return true}
    }
    state.rage=Math.min(RAGE,state.rage+1)
    const maimed=tool!=='awl'&&(tool==='saw'||state.hits>MAIMS)&&blood.sever(a)!==0
    state.lost=blood.state.lost
    if(lying){
      fall.t=TUMBLE.flight
      fall.said=false
      fall.maimed=maimed
      fall.jolt=1
      puddle()
      return true
    }
    const start=at.clone()
    let far=1.9
    while(far>0&&solids.blocked(at.x+Math.sin(a)*far,at.z+Math.cos(a)*far,.3))far-=.3
    far=Math.max(0,far)
    fall={t:0,yaw:a+Math.PI,from:start,rest:new T.Vector3(start.x+Math.sin(a)*far,start.y,start.z+Math.cos(a)*far),said:state.dead,jolt:0,wet:false,maimed,dead:state.dead}
    state.down=true
    state.canPass=false
    state.left=0
    toss=null;ball.visible=false
    return true
  }
  /** Mancha la arena bajo la cabeza. */
  function puddle(){blood.puddle(fall.rest.x-Math.sin(fall.yaw)*(1.3+rng()*.4)+(rng()-.5)*.4,fall.rest.z-Math.cos(fall.yaw)*(1.3+rng()*.4)+(rng()-.5)*.4)}
  function stand(){
    at.copy(fall.rest)
    person.rotation.set(0,fall.yaw,0)
    fall=null
    state.down=false
    goal.set(at.x,0,at.z)
    regroup=true // vuelve a plantarse delante, al alcance del bate
  }
  function tumbling(dt,time){
    fall.t+=dt
    if(fall.dead)fall.t=Math.min(fall.t,TUMBLE.lying) // muerto: no se levanta
    const pose=tumble(fall.t)
    if(!fall.said&&fall.t>.85){fall.said=true;say(fall.maimed?'brazo':'golpe')}
    if(pose.done){
      stand()
      if(['espera','vuelve','juega','lucirse'].includes(state.mode))state.mode='viene' // viene a pedir explicaciones
      wait=Math.min(wait,.5)
      return
    }
    at.lerpVectors(fall.from,fall.rest,pose.slide)
    fall.jolt=Math.max(0,fall.jolt-dt*4)
    if(!pose.flying&&!fall.wet){fall.wet=true;puddle()}
    at.y+=pose.lift+.12*Math.sin(Math.PI*fall.jolt)
    person.rotation.set(pose.tilt,fall.yaw,0,'YXZ')
    person.userData.animate(time,0,pose.flying?'jump':fall.t>.85&&!fall.dead?'cheer':'idle')
  }
  /** Vuelve a la vida en su sitio, con los brazos que le queden. */
  function revive(){
    fall=null
    state.dead=false;state.down=false;state.stabs=0;state.rage=0
    at.set(HOME.x,at.y,HOME.z);person.rotation.set(0,1.2,0)
    goal.set(HOME.x,0,HOME.z)
    state.mode='espera'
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
    blood.update(dt)
    const touched=girl.update(dt,time,rallying()&&!fall&&dist(at,DARIO_SPOT)<.6?person:null)
    if(touched==='dario')hit=.32
    if(girl.state.mode!=='fuera')girl.person.visible=dist(player,girl.person.position)<112
    if(state.dead){
      if(dist(player,at)>REVIVES)revive()
      else{person.visible=true;return tumbling(dt,time)}
    }
    if(fall&&match.active)stand()
    if(fall)return tumbling(dt,time)
    let speed=0
    const away=dist(player,at)
    if(match.active){
      if(!playing){
        // Entrenador de banda, dentro de plano también en un móvil vertical.
        playing=true
        if(rallying())girl.rest(SEAT)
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
      // Al volver de lejos, toca escena nueva.
      if(away>70&&!gone){gone=true;setScene(pickScene())}
      else if(away<60)gone=false
      if(rallying()){
        if(near&&state.mode==='juega'){state.mode='lucirse';shows=0;wait=Math.min(wait,.8)}
        if(!near&&state.mode==='lucirse')state.mode='juega'
        if(wait<=0&&away<34){
          if(state.mode==='juega')say('piropo')
          else if(shows<SHOWS){shows++;say('lucirse')}
          else{girl.rest(SEAT);state.mode='viene'} // deja el peloteo y va a contárselo
        }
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
        if(state.mode==='viene'||regroup||Math.hypot(goal.x-x,goal.z-z)>1.1)goal.set(x,0,z)
        regroup=false
        speed=go(dt,clamp(away*1.1,2.2,6.6))
        // Con la chica sentada cerca, le habla en voz baja de ella.
        const gossip=girl.state.mode==='sentada'
        if(state.mode==='viene'&&away<3.4){state.mode='charla';say(gossip?'susurro':'saludo')}
        else if(state.mode==='charla'&&wait<=0&&!toss)say(gossip&&rng()<.35?'susurro':rng()<.7*state.rage/(state.rage+2)?(rng()<.5?'golpe':'insulto'):CHAT[chat++%CHAT.length])
      }else if(state.mode==='vuelve'){
        speed=go(dt,1.7)
        if(!speed&&state.scene==='chica'){state.mode='juega';girl.play(GIRL_SPOT)} // vuelve al peloteo
        else if(!speed)state.mode='espera'
      }else if(!rallying()&&wait<=0&&away<34)say('espera')
      // Se aparta si el jugador le pasa por encima.
      if(away<.75){
        const a=away>.01?Math.atan2(at.x-player.x,at.z-player.z):yaw+1.5,x=player.x+Math.sin(a)*.75,z=player.z+Math.cos(a)*.75
        if(!solids.blocked(x,z,.28)){at.x=x;at.z=z}
      }
      // Peloteando mira a la chica, salvo cuando se luce delante del jugador.
      const look=rallying()&&!(state.mode==='lucirse'&&state.left>0)?girl.person.position:player
      if(!speed&&state.mode!=='vuelve'&&(away<34||rallying()))turn(Math.atan2(look.x-at.x,look.z-at.z),1-Math.exp(-7*dt))
      flyBall(dt,player)
    }
    state.canPass=state.mode==='charla'&&!toss&&away<6
    person.visible=away<112
    // Medio muerto, pero sigue: se tambalea cuanto más ha cobrado.
    person.rotation.z=state.rage*.016*Math.sin(time*2.3)
    if(person.visible)person.userData.animate(time,speed,hit>0?'hit':speed>3?'run':speed>.1?'walk':cheer>0?'cheer':'idle')
  }
  return {update,pass,strike,state,person,girl}
}
