/**
 * Mobiliario y detalle urbano: árboles (pino piñonero y árbol de calle),
 * contenedores de recogida selectiva y equipamiento de azoteas.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Cada pieza
 * escribe en un Batch; las colisiones se insertan una sola vez aunque el
 * bloque de ciudad se regenere.
 */
import {TAU, random} from './shapes.js'
import {inside} from './geography.js'
import {branch, canopyCards} from './foliage.js'

/**
 * Azotea transitable: caseta de escalera, aparatos de aire acondicionado,
 * antenas de televisión, depósitos de agua y placas solares, como en los
 * bloques de pisos de la costa (Street View de Castelldefels, 2026).
 */
export function rooftop(b,o,p,h,rng){
  const spot=(margin)=>{
    for(let k=0;k<8;k++){
      const x=o.x+(rng()-.5)*o.w,z=o.z+(rng()-.5)*o.d
      if([[0,0],[margin,0],[-margin,0],[0,margin],[0,-margin]].every(([u,v])=>inside(x+u,z+v,p)))return [x,z]
    }
    return null
  }
  const a=Math.atan2(p[1][1]-p[0][1],p[1][0]-p[0][0])
  const stair=o.floors>2&&o.w*o.d>60&&spot(2)
  if(stair){
    b.box(0xefe6d6,stair[0],h+1.2,stair[1],2.4,2.4,2.6,-a)
    b.box(0xd9cbb5,stair[0],h+2.45,stair[1],2.6,.12,2.8,-a)
    b.box(0x5b4a3e,stair[0]+Math.cos(a)*1.21,h+1,stair[1]-Math.sin(a)*1.21,.05,1.9,.85,-a)
  }
  const units=Math.min(6,Math.floor(o.w*o.d/70))
  for(let i=0;i<units;i++){
    const at=spot(.6)
    if(!at)continue
    b.box(0xdcdedb,at[0],h+.33,at[1],.82,.58,.32,-a)
    b.cyl(0x8d918f,at[0]+Math.cos(a)*.12,h+.34,at[1]-Math.sin(a)*.12,.2,.33,.2,10,-a,Math.PI/2)
  }
  if(rng()<.7){
    const at=spot(.4)
    if(at){
      b.cyl(0x9aa2a6,at[0],h+1.6,at[1],.025,3.2)
      for(const [y,w] of [[2.4,1.1],[2.75,.8],[3.05,.55]])b.box(0xb7bec1,at[0],h+y,at[1],w,.025,.025,rng()*3)
      if(rng()<.5)b.cyl(0xe8ecee,at[0],h+1.9,at[1]+.25,.32,.06,.32,12,0,1.1)
    }
  }
  if(rng()<.35){
    const at=spot(1)
    if(at){
      b.cyl(0xf1f1ec,at[0],h+.75,at[1],.55,1.1,.55,12)
      b.cyl(0x3d5a6c,at[0],h+1.32,at[1],.57,.06,.57,12)
    }
  }
  if(o.floors<5&&rng()<.3){
    const at=spot(1.4)
    if(at)for(let k=-1;k<=1;k++)b.box(0x1f3550,at[0]+Math.cos(a)*k*1.05,h+.5,at[1]-Math.sin(a)*k*1.05,1,.05,1.65,-a,.55)
  }
}

/**
 * Árbol urbano con ramas de sección variable, acículas en estratos en el
 * pino piñonero y brotes altos en los árboles de hoja ancha. Los detalles
 * usan su propia semilla para no desplazar otros objetos del mismo bloque.
 */
export function tree(b,x,z,h,rng){
  const pine=rng()<.44, bark=b.bark??b
  const local=random(Math.round((x*941+z*953+h*79)*151))
  const lx=((pine?rng:local)()-.5)*h*(pine?.22:.088)
  const lz=((pine?rng:local)()-.5)*h*(pine?.22:.088)
  const tx=x+lx,tz=z+lz
  const fork=h*(pine?.56+local()*.097:.38+local()*.094)
  const girth=(pine?.175:.145)*(.77+h*.047)*(.9+.15*local())
  const wood=pine?[0x765741,0x80624b,0x6d5647]:[0x978575,0x897362,0xa4917d]
  const tone=wood[Math.floor(local()*3)]
  const kink=(local()-.5)*.24
  branch(bark,tone,[
    [x,-.056,z,girth*1.52,.62],[x,.13,z,girth*1.18,.79],
    [x+lx*.11,.48,z+lz*.11,girth],
    [x+lx*.48+kink,fork*.58,z+lz*.48-kink,girth*.93],
    [tx,fork,tz,girth*.75,.89],[tx,fork+h*.095,tz,girth*.48,.74],
    [tx,h*.81,tz,.018,.58]
  ],9)

  const phase=local()*TAU
  const forks=[]
  for(let k=0;k<3;k++){
    const a=phase+k*TAU/3+(rng()-.5)*.69
    const u=Math.cos(a),v=Math.sin(a),d=h*(pine?.155:.13)
    const end=[tx+u*d,h*(pine?.735:.61)+h*local()*.05,tz+v*d]
    forks.push(end)
    branch(bark,tone,[
      [tx,fork+h*.034*k,tz,girth*.53,.76],
      [tx+u*d*.44,fork+h*(pine?.09:.123),tz+v*d*.44,girth*.43,.87],
      [...end,girth*.26,.71]
    ],5)
  }

  const count=pine?9:7
  const green=pine?[0xfff9d1,0xf3ffd9,0xf3f7de]:[0xd7e9c4,0xeaf0c8,0xdaeecb]
  const kind=pine?'pine':'leaf'
  const center=[tx,h*(pine?.845:.755),tz]
  for(let j=0;j<count;j++){
    const a=2.4*j+phase+rng()*.49
    const u=Math.cos(a),v=Math.sin(a)
    const d=j?h*(pine?.15+rng()*.18:.1+rng()*.143):0
    const height=pine?h*(.963+rng()*.084)-d*.68:h*(.695+(j%3)*.07+rng()*.039)
    const c=[tx+d*u,height,tz+d*v]
    const r=[h*(.163+rng()*.056),h*(pine?.094+local()*.047:.146+rng()*.058),h*(.162+rng()*.046)]
    // Cada brote nace en la rama secundaria más próxima.
    const start=j?forks.reduce((p,q)=>(p[0]-q[0])*u+(p[2]-q[2])*v>0?p:q):[tx,h*.79,tz]
    const elbow=[start[0]*.37+c[0]*.63, start[1]*.64+c[1]*.36, start[2]*.37+c[2]*.63]
    branch(bark,tone,[[...start,.051,.77],[...elbow,.032,.7],[...c,.009,.62]],4)
    if(!b.foliage){
      const fallback=pine?0x4d7041:rng()<.5?0x769843:0x709247
      b.oval(fallback,...c,...r,a,.12,0,1)
      continue
    }
    const color=green[j%3]
    canopyCards(b.foliage,color,c,r,kind,center,rng)
    const side=local()>.5?-1:1
    const small=[c[0]+h*(.062*u-.077*v*side),c[1]+h*(local()*.13-.075),c[2]+h*(.062*v+.077*u*side)]
    branch(bark,tone,[[...elbow,.027,.75],[...small,.006,.65]],3)
    canopyCards(b.foliage,color,small,[r[0]*.68,r[1]*.83,r[2]*.65],kind,center,local,3)
  }
}
// Bins are inserted once into the collision grid even if a cell is rebuilt.
const placedBins=new Set()
/**
 * Isla de contenedores de recogida selectiva junto al bordillo: resto
 * (gris), envases (amarillo), papel (azul), orgánico (marrón) y el iglú del
 * vidrio (verde), como en las calles de Castelldefels.
 */
export function bins(b,point,len,w,rng,solids,fx,fz){
  // Parking lane on wide streets; against the kerb, on the pavement, on narrow ones.
  const v=len*(.3+rng()*.4),side=rng()<.5?-1:1,a=Math.atan2(-fz,fx),off=w>=6.2?w*.5-.85:w*.5+.62
  const kinds=[[0x5d6264,0x3f4446],[0xf0c02c,0xd9a91c],[0x2b67b5,0x1f5296],[0x7a5534,0x5e4027]]
  kinds.forEach(([body,lid],i)=>{
    const [x,z]=point(v+(i-2)*1.85,off*side)
    b.box(body,x,.72,z,1.65,1.3,1.15,a)
    b.box(lid,x,1.42,z,1.72,.12,1.22,a)
    b.box(0x2b2f31,x,.08,z,1.5,.16,1.05,a)
    const key=Math.round(x*10)+','+Math.round(z*10)
    if(!placedBins.has(key)){placedBins.add(key);solids.box(x,z,1.65,1.15,a,1.5,'bin')}
  })
  const [x,z]=point(v+2*1.85+.3,off*side)
  b.cyl(0x3e8a45,x,.75,z,.72,1.5,.55,12)
  b.oval(0x357a3c,x,1.55,z,.55,.25,.55)
  const key=Math.round(x*10)+','+Math.round(z*10)
  if(!placedBins.has(key)){placedBins.add(key);solids.box(x,z,1.4,1.4,0,1.6,'bin')}
  return side
}


const placedCars = new Set()
const parkedTints = [0xb9bcbf, 0x2d3440, 0xf1f0ea, 0x8a1f24, 0x3c5f86, 0x1f2124, 0x6f7a72, 0xc9b48a]
/**
 * Fila de coches aparcados en cordón junto al bordillo, en el lado `side`.
 * Geometría baja (cajas) dentro del Batch para no sumar draw calls; los
 * conducibles están en actors/car.js. Bloquean el paso como un sólido.
 * @param {(v:number,t?:number)=>[number,number]} point v a lo largo del eje, t lateral
 * @param {(x:number,z:number)=>boolean} [skip] huecos (vados, el coche del jugador)
 */
export function parkedCars(b, point, len, w, rng, solids, fx, fz, side, skip = () => false) {
  const a = Math.atan2(-fz, fx), t = (w * .5 - .95) * side
  for (let v = 8 + rng() * 3; v < len - 8; v += 4.9 + rng() * 1.4) {
    if (rng() < .3) continue
    const [x, z] = point(v, t)
    if (skip(x, z)) continue
    const tint = parkedTints[(rng() * parkedTints.length) | 0], glass = 0x2a3a44
    const along = (d, l = 0) => [x + fx * d - fz * l, z + fz * d + fx * l]
    b.box(tint, x, .55, z, 4.05, .58, 1.72, a)
    // Cabin set back from the centre, with the windows as a slightly wider dark band.
    const [cx, cz] = along(-.25)
    b.box(tint, cx, 1.06, cz, 2.05, .46, 1.5, a)
    b.box(glass, cx, 1.07, cz, 2.08, .36, 1.53, a)
    b.box(0x22262a, x, .3, z, 4.12, .16, 1.76, a)
    for (const d of [-1.3, 1.3]) for (const l of [-.78, .78]) {
      const [X, Z] = along(d, l)
      b.box(0x15181b, X, .31, Z, .62, .62, .22, a)
    }
    const [hx, hz] = along(2.03), [rx, rz] = along(-2.03)
    b.box(0xf3efe0, hx, .62, hz, .04, .12, 1.3, a)
    b.box(0xb3262a, rx, .66, rz, .04, .12, 1.3, a)
    const key = Math.round(x * 10) + ',' + Math.round(z * 10)
    if (!placedCars.has(key)) { placedCars.add(key); solids.box(x, z, 4.05, 1.72, a, 1.4, 'car') }
  }
}
