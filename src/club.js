/**
 * Clientela de El Péndulo: dentro de la sala (places/pendulo.js › DANCE_HALL)
 * bailan jubilados, calvos la mayoría, y en la barra unos cuantos huelen la
 * harina de pan blanco. Seis de los que bailan son una banda (`GANG`): si el
 * jugador entra, van a por él, lo persiguen y le pegan. Suena reguetón (reggaeton.js): `clubMusic` dice
 * cuánto y con qué claridad se oye desde donde está el jugador.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 */
import {createPerson} from './actors.js'
import {random,TAU,mix} from './shapes.js'
import {DANCE_HALL,BEACH_DOOR,DANCE_DOOR} from './places/pendulo.js'

const skins=[0xe9b48f,0xd8a07a,0xc98a63,0xf0c3a0,0xb57a55]
const greys=[0xd9d6d0,0xbdb9b2,0xf2f0ea,0x9a958e]
const shirts=[0xd9c9a3,0x8b6b4a,0x6f7f8c,0xa64b3c,0xe8e2d0,0x4c5d43,0x9c8bb5,0xc9a24b]
const trousers=[0x4a4a52,0x2f3442,0x6b5a45,0x575049]

/**
 * Cuánto se oye la música de la discoteca desde (x, z). Dentro, a tope y
 * clara; fuera, baja con la distancia a la puerta de la playa y suena tapada.
 * @returns {{level:number, open:number}} level 0..1; open 1 dentro, 0 fuera
 */
export function clubMusic(x,z){
  const {x0,x1,z0,z1}=DANCE_HALL
  if(x>x0-.5&&x<x1+.5&&z>z0-.5&&z<z1+.7)return {level:1,open:1}
  const d=Math.hypot(x-BEACH_DOOR.x,z-BEACH_DOOR.z)
  // El paso de la tarima, frente a la puerta abierta, se oye algo más claro.
  const open=Math.abs(x-BEACH_DOOR.x)<BEACH_DOOR.width&&z>BEACH_DOOR.z&&z<BEACH_DOOR.z+9?.5*(1-(z-BEACH_DOOR.z)/9):0
  return {level:Math.max(0,Math.min(.75,3/(1+d/2.5))-d/90),open}
}

/** Aspecto de un jubilado; tres de cada cuatro, calvos. */
export function elderLook(i){
  return {name:'jubilado'+i,skin:skins[i%skins.length],hair:greys[i%greys.length],
    shirt:shirts[i%shirts.length],shorts:trousers[i%trousers.length],bald:i%4!==3,old:true,width:.98+.02*(i%3)}
}

/** La banda: los seis primeros bailarines atacan a quien entra en la sala. */
export const GANG=6
/** Persecución: velocidad (m/s), distancia del puñetazo (m), pausa entre puñetazos (s) y hasta dónde siguen (m de la sala). */
export const CHASE={speed:3.6,punch:1.05,every:1.1,leash:45}
// Puertas: punto de dentro y de fuera (la de la playa y la del lateral oeste).
const DOORS=[{in:{x:BEACH_DOOR.x,z:4.3},out:{x:BEACH_DOOR.x,z:6.3}},{in:{x:-9.8,z:DANCE_DOOR.z},out:{x:-14.4,z:DANCE_DOOR.z}}]
const HALL={x:-5,z:1.5}
const dist2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
/** Si (x, z) está dentro de la sala, el pasillo de la puerta oeste incluido. */
export function inHall({x,z}){
  return x>-10.45&&x<.4&&z>-1.95&&z<4.95||x>-13.6&&x<=-10.45&&z>-1.95&&z<-.25
}
/** Siguiente punto hacia `to` desde `from`: si uno está dentro y el otro fuera, pasa por la puerta más corta. */
export function route(from,to){
  const a=inHall(from)
  if(a===inHall(to))return to
  const near=a?'in':'out',far=a?'out':'in'
  let best=DOORS[0],least=Infinity
  for(const d of DOORS){const c=dist2(from,d[near])+dist2(d[far],to);if(c<least){least=c;best=d}}
  // Ya en el umbral: cruza al otro lado.
  return dist2(from,best[far])<dist2(best.in,best.out)+.2?best[far]:best[near]
}

/**
 * Pone la clientela en la sala. Devuelve la actualización por fotograma
 * `(time, focus, world)`, con `people` (los bailarines y los de la barra) y
 * `gang` (estado de la banda, para pruebas). La actualización devuelve los
 * puñetazos que el jugador recibe en ese fotograma (desde dónde le dan).
 * @param {import('three').Object3D} scene
 * @param {{blocked:(x:number,z:number,r?:number)=>boolean}} [solids]
 */
export function createClub(scene,solids={blocked:()=>false}){
  const {x0,x1,z0,z1,bar}=DANCE_HALL,rng=random(1957),people=[]
  const add=(i,x,z,yaw,action)=>{
    const g=createPerson(40+i,{look:elderLook(i)})
    g.position.set(x,.02,z);g.rotation.y=yaw
    scene.add(g)
    people.push({g,action,phase:rng()*TAU,home:{x,z,yaw}})
  }
  // Bailando en la pista, mirando más o menos hacia la cabina y el cristal.
  for(let i=0;i<12;i++){
    const x=mix(x0+1.9,x1-.8,(i%4+rng()*.5)/4),z=mix(z0+.9,z1-.6,(Math.floor(i/4)+rng()*.5)/3)
    add(i,x,z,(rng()-.5)*2.4+(i%2?Math.PI:0),'dance')
  }
  // En la barra, de cara a ella (al oeste), con la nariz en la harina.
  for(let i=0;i<4;i++)add(12+i,bar+.75,.4+i*1.1,-Math.PI/2,'sniff')
  const gang=people.slice(0,GANG).map(p=>Object.assign(p,{mode:'baila',cool:0,swing:0}))
  const state={angry:false,punches:0}
  /** Un paso hacia `goal`; si choca, prueba a rodear. Devuelve si se ha movido. */
  function step(p,goal,dt){
    const at=p.g.position,a=Math.atan2(goal.x-at.x,goal.z-at.z),len=Math.min(CHASE.speed*dt,dist2(at,goal))
    for(const turn of [0,.6,-.6,1.2,-1.2,1.8,-1.8]){
      const x=at.x+Math.sin(a+turn)*len,z=at.z+Math.cos(a+turn)*len
      if(!solids.blocked(x,z,.25)){at.x=x;at.z=z;p.g.rotation.y=a+turn;return true}
    }
    return false
  }
  /**
   * @param {number} time
   * @param {{x:number,z:number}} focus
   * @param {{dt?:number, player?:{x:number,z:number}|null, isDown?:(g:object)=>boolean}} [world]
   *   player: el jugador a pie (null si va en un vehículo); isDown: si alguien está tumbado (bat.js)
   * @returns {{x:number,z:number}[]} puñetazos al jugador
   */
  const update=(time,focus,{dt=0,player=null,isDown=()=>false}={})=>{
    const near=Math.abs(focus.x+5)<70&&Math.abs(focus.z-1)<60,hits=[]
    // Cuando alguien entra, la banda va a por él; se rinde si se aleja mucho o se sube a un coche.
    if(player&&inHall(player))state.angry=true
    if(!player||dist2(player,HALL)>CHASE.leash)state.angry=false
    for(const p of gang){
      if(isDown(p.g))continue
      p.cool-=dt;p.swing-=dt
      if(state.angry){
        p.mode='ataca'
        if(dist2(p.g.position,player)>CHASE.punch*.8)step(p,route(p.g.position,player),dt)
        else p.g.rotation.y=Math.atan2(player.x-p.g.position.x,player.z-p.g.position.z)
        if(dist2(p.g.position,player)<CHASE.punch&&p.cool<=0){
          p.cool=CHASE.every+rng()*.4;p.swing=.4
          hits.push({x:p.g.position.x,z:p.g.position.z})
          state.punches++
        }
      }else if(p.mode!=='baila'){
        // De vuelta a su sitio en la pista, a seguir bailando.
        p.mode='vuelve'
        if(dist2(p.g.position,p.home)<.15){p.mode='baila';p.g.position.set(p.home.x,.02,p.home.z);p.g.rotation.y=p.home.yaw}
        else step(p,route(p.g.position,p.home),dt*.6)
      }
    }
    // No se meten unos dentro de otros.
    for(let i=0;i<gang.length;i++)for(let j=i+1;j<gang.length;j++){
      const a=gang[i].g.position,b=gang[j].g.position,d=dist2(a,b)
      if(d>.55||d<1e-4||gang[i].mode==='baila'||gang[j].mode==='baila')continue
      const k=(.55-d)/2/d,dx=(a.x-b.x)*k,dz=(a.z-b.z)*k
      if(!solids.blocked(a.x+dx,a.z+dz,.25)){a.x+=dx;a.z+=dz}
      if(!solids.blocked(b.x-dx,b.z-dz,.25)){b.x-=dx;b.z-=dz}
    }
    for(const p of people){
      const chasing=p.mode==='ataca'||p.mode==='vuelve'
      p.g.visible=near||chasing
      if(!p.g.visible||isDown(p.g))continue
      if(p.swing>0)p.g.userData.animate(time,0,'hit')
      else if(chasing)p.g.userData.animate(time,p.mode==='vuelve'?CHASE.speed*.6:CHASE.speed,'run')
      else p.g.userData.animate(time+p.phase,0,p.action)
    }
    return hits
  }
  update.people=people.map(p=>p.g)
  update.gang=state
  return update
}
