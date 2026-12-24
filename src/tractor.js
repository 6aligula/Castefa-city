/**
 * La pala del tractor de la playa: subirla y bajarla (F), cargar arena al
 * avanzar con ella abajo, vaciarla en montones (G) y arrastrar a la gente que
 * pilla por delante. Humor de dibujos animados, como el bate: al soltarlos se
 * caen, se levantan y siguen con lo suyo (bat.js › knock).
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Sin DOM: se
 * prueba en test/tractor.test.js. La geometría de la pala es
 * actors/tractor.js › LOADER; la conducción, physics.js › stepCar con TRACTOR.
 *
 * Orden en cada fotograma (como bat.js): `restore` antes de life.js, que
 * mueve a cada uno por su camino, y `update` después.
 */
import * as T from 'three'
import {LOADER} from './actors.js'
import {walkZ,shore} from './geography.js'
import {clamp,mix} from './shapes.js'
import {sand} from './surfaces.js'

/** Velocidad de los brazos, fracción del recorrido por segundo. */
const ARM_RATE=.75
/** Metros de avance con la pala abajo para llenarla de arena. */
const FILL=3.5
/** Duración del vuelco del cazo al vaciar, s; a mitad cae lo que lleva. */
const DUMP=1.2
/** Gente que cabe a la vez delante del cazo. */
const SEATS=[0,.62,-.62,.98,-.98,.3]
/** Parado más de esto, s, los que lleva se escurren y caen. */
const LET_GO=1.5
/** Montones de arena que se recuerdan (los más viejos se reaprovechan). */
const PILES=24

/**
 * Pose de la pala en ejes del tractor.
 * @param {number} height 0 abajo .. 1 arriba
 * @returns {{angle:number, floor:number, mouth:number}} ángulo de los brazos,
 *   altura del fondo del cazo y distancia de la boca al centro del tractor, m
 */
export function bucketPose(height){
  const {pivot,arm,low,high,floor,mouth}=LOADER
  const angle=mix(low,high,clamp(height,0,1))
  return {angle,floor:pivot.y+arm*Math.sin(angle)+floor,mouth:pivot.z+arm*Math.cos(angle)+mouth}
}

/**
 * Huella del tractor en planta: círculos a lo largo del eje, en metros desde
 * el centro, con su radio. El cazo solo cuenta abajo (arriba pasa por encima).
 * @param {number} height pose de la pala
 * @returns {{u:number, r:number, y:number}[]} y: altura del obstáculo que salva
 */
export function tractorBody(height){
  const {floor,mouth}=bucketPose(height)
  return [{u:-.9,r:1.12,y:0},{u:.75,r:.9,y:0},{u:mouth-.45,r:1.02,y:Math.max(0,floor)}]
}

/** Arena de playa donde la pala puede cargar: entre el paseo y la orilla mojada. */
export const onSand=(x,z)=>z>walkZ(x)+2.5&&z<shore(x)+.5

/**
 * @param {T.Group} tractor actor de actors/tractor.js
 * @param {{scene?:T.Object3D, people:T.Group[], sound:(name:string)=>void,
 *   knock:(g:T.Group, from:T.Vector3)=>void, isDown:(g:T.Group)=>boolean,
 *   special?:{person:T.Group, strike:(from:T.Vector3, tool?:string)=>boolean, state:{down:boolean}}}} world
 *   knock e isDown: los de bat.js; special: Darío, que cae por su cuenta
 */
export function createLoader(tractor,{scene,people,sound,knock,isDown,special}){
  const at=tractor.position
  const state={raise:0,height:0,tip:0,load:0,carried:0,piles:0,dumps:0}
  const carried=new Map(),piles=[]
  let dumping=-1,stopped=0,scooping=false
  const mound=new T.InstancedMesh(new T.SphereGeometry(1,14,7,0,Math.PI*2,0,Math.PI/2),sand('#e9cd98'),PILES)
  mound.count=0;mound.receiveShadow=mound.castShadow=true;mound.frustumCulled=false
  scene?.add(mound)
  const m=new T.Object3D()

  /** Punto del suelo bajo la boca del cazo, en el mundo. */
  function mouthAt(){
    const {mouth}=bucketPose(state.height),a=tractor.rotation.y
    return {x:at.x+Math.sin(a)*mouth,z:at.z+Math.cos(a)*mouth}
  }
  /** Posición de g en ejes del tractor: f hacia delante y s de lado. */
  function local(g){
    const a=tractor.rotation.y,dx=g.position.x-at.x,dz=g.position.z-at.z
    return {f:dx*Math.sin(a)+dz*Math.cos(a),s:dx*Math.cos(a)-dz*Math.sin(a)}
  }
  /** Sube la pala si está abajo y la baja si está arriba. */
  function toggle(){
    state.raise=state.raise?0:1
    sound('click')
    return state.raise
  }
  /** Vuelca el cazo. Devuelve false si ya está vaciando. */
  function dump(){
    if(dumping>=0)return false
    dumping=0
    return true
  }
  /** Suelta a quien lleva: se cae hacia delante y luego se levanta. */
  function releaseAll(){
    for(const [g,v] of carried){
      g.userData.animate=v.animate
      g.position.y=.04
      g.rotation.copy(v.turn)
      knock(g,at)
    }
    if(carried.size)sound('bat')
    carried.clear()
    state.carried=0
  }
  /** Antes de life.js: cada uno a su sitio para que siga su camino. */
  function restore(){
    for(const [g,v] of carried){g.position.copy(v.base);g.rotation.copy(v.turn)}
  }
  function addPile(x,z,size){
    let p=piles.find(p=>Math.hypot(p.x-x,p.z-z)<1)
    if(p)p.size=Math.min(2.5,p.size+size)
    else{
      if(piles.length>=PILES)piles.shift()
      piles.push(p={x,z,size})
    }
    drawPiles()
  }
  function drawPiles(){
    piles.forEach((p,i)=>{
      const r=.95*Math.sqrt(p.size)
      m.position.set(p.x,0,p.z);m.scale.set(r,.5*p.size**.7,r);m.rotation.set(0,i*1.7,0)
      m.updateMatrix();mound.setMatrixAt(i,m.matrix)
    })
    mound.count=piles.length
    mound.instanceMatrix.needsUpdate=true
    state.piles=piles.length
  }
  function catchPeople(speed,dt){
    const {mouth}=bucketPose(state.height),low=state.height<.3,w=LOADER.width/2+.1
    for(const g of people){
      if(!g.visible||carried.has(g)||isDown(g)||g.rotation.x<-1)continue
      const {f,s}=local(g)
      if(Math.abs(s)>w)continue
      if(low&&speed>.4&&f>mouth-.9&&f<mouth+.45&&carried.size<SEATS.length){
        const free=SEATS.find(x=>![...carried.values()].some(v=>v.seat===x))
        carried.set(g,{seat:free,base:g.position.clone(),turn:g.rotation.clone(),animate:g.userData.animate})
        g.userData.animate=()=>{}
        sound('hit')
      }else if(!low&&speed>.5&&f>1.6&&f<2.7&&Math.abs(s)<.95){
        knock(g,at)
        sound('bat')
      }
    }
    const d=special?.person
    if(d&&d.visible&&!special.state.down&&Math.abs(speed)>.5){
      const {f,s}=local(d)
      if(Math.abs(s)<w&&f>1.6&&f<mouth+.45&&special.strike(at,'bat'))sound('bat')
    }
  }
  function carry(time){
    const {mouth,floor}=bucketPose(state.height),a=tractor.rotation.y,up=clamp(state.height*5,0,1)
    for(const [g,v] of carried){
      v.base.copy(g.position);v.turn.copy(g.rotation)
      const f=mouth+mix(.25,-.42,up)
      g.position.set(at.x+Math.sin(a)*f+Math.cos(a)*v.seat,floor+.03,at.z+Math.cos(a)*f-Math.sin(a)*v.seat)
      g.rotation.set(mix(-.45,-1,up),a,0,'YXZ')
      v.animate(time,0,up>.5?'sit':'jump')
    }
  }
  /**
   * Después de life.js.
   * @param {number} dt
   * @param {number} time reloj del juego
   * @param {number} speed velocidad del tractor, m/s (negativa marcha atrás)
   */
  function update(dt,time,speed){
    state.height=state.raise?Math.min(state.raise,state.height+dt*ARM_RATE):Math.max(0,state.height-dt*ARM_RATE)
    if(dumping>=0){
      const before=dumping
      dumping+=dt
      state.tip=clamp(Math.min(dumping/.45,(DUMP-dumping)/.4),0,1)
      if(before<DUMP/2&&dumping>=DUMP/2){
        state.dumps++
        if(state.load>.02){const p=mouthAt();addPile(p.x,p.z,state.load);state.load=0;sound('dump')}
        releaseAll()
      }
      if(dumping>=DUMP){dumping=-1;state.tip=0}
    }
    // Pala abajo y avanzando sobre arena: se llena, y antes se come los montones.
    const p=mouthAt(),dig=state.height<.12&&speed>.3&&state.tip===0&&onSand(p.x,p.z)&&state.load<1
    if(dig){
      let gain=speed*dt/FILL
      const pile=piles.find(q=>Math.hypot(q.x-p.x,q.z-p.z)<.95*Math.sqrt(q.size)+.4)
      if(pile){
        const take=Math.min(pile.size,gain*3)
        pile.size-=take;gain=take
        if(pile.size<.05)piles.splice(piles.indexOf(pile),1)
        drawPiles()
      }
      state.load=Math.min(1,state.load+gain)
      if(!scooping)sound('scoop')
    }
    scooping=dig
    catchPeople(speed,dt)
    stopped=Math.abs(speed)<.15?stopped+dt:0
    if(carried.size&&(speed<-.2||stopped>LET_GO&&state.height<.3))releaseAll()
    carry(time)
    state.carried=carried.size
    tractor.userData.loader(bucketPose(state.height).angle,state.tip,state.load)
  }
  return {state,toggle,dump,restore,update,releaseAll,carrying:g=>carried.has(g),get piles(){return piles}}
}
