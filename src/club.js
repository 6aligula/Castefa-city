/**
 * Clientela de El Péndulo: dentro de la sala (places/pendulo.js › DANCE_HALL)
 * bailan jubilados, calvos la mayoría, y en la barra unos cuantos huelen la
 * harina de pan blanco. Suena reguetón (reggaeton.js): `clubMusic` dice
 * cuánto y con qué claridad se oye desde donde está el jugador.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 */
import {createPerson} from './actors.js'
import {random,TAU,mix} from './shapes.js'
import {DANCE_HALL,BEACH_DOOR} from './places/pendulo.js'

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

/**
 * Pone la clientela en la sala. Devuelve la actualización por fotograma
 * `(time, focus)`, con `people` (los bailarines y los de la barra).
 * @param {import('three').Object3D} scene
 */
export function createClub(scene){
  const {x0,x1,z0,z1,bar}=DANCE_HALL,rng=random(1957),people=[]
  const add=(i,x,z,yaw,action)=>{
    const g=createPerson(40+i,{look:elderLook(i)})
    g.position.set(x,.02,z);g.rotation.y=yaw
    scene.add(g)
    people.push({g,action,phase:rng()*TAU})
  }
  // Bailando en la pista, mirando más o menos hacia la cabina y el cristal.
  for(let i=0;i<12;i++){
    const x=mix(x0+1.9,x1-.8,(i%4+rng()*.5)/4),z=mix(z0+.9,z1-.6,(Math.floor(i/4)+rng()*.5)/3)
    add(i,x,z,(rng()-.5)*2.4+(i%2?Math.PI:0),'dance')
  }
  // En la barra, de cara a ella (al oeste), con la nariz en la harina.
  for(let i=0;i<4;i++)add(12+i,bar+.75,.4+i*1.1,-Math.PI/2,'sniff')
  const update=(time,focus)=>{
    const near=Math.abs(focus.x+5)<70&&Math.abs(focus.z-1)<60
    for(const {g,action,phase} of people){
      g.visible=near
      if(near)g.userData.animate(time+phase,0,action)
    }
  }
  update.people=people.map(p=>p.g)
  return update
}
