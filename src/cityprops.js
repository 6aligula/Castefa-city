/**
 * Mobiliario y detalle urbano: árboles (pino piñonero y árbol de calle),
 * contenedores de recogida selectiva y equipamiento de azoteas.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Cada pieza
 * escribe en un Batch; las colisiones se insertan una sola vez aunque el
 * bloque de ciudad se regenere.
 */
import {TAU} from './shapes.js'
import {inside} from './geography.js'
import {canopyCards} from './foliage.js'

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
 * Árbol urbano. El 44 % son pinos piñoneros (Pinus pinea), muy comunes en
 * Castelldefels: tronco alto, inclinado y desnudo, y copa plana en parasol.
 * El resto son árboles de calle de copa redondeada (plátanos, tipuanas).
 */
export function tree(b,x,z,h,rng){
  const pine=rng()<.44
  if(pine){
    const lx=(rng()-.5)*h*.22,lz=(rng()-.5)*h*.22,top=[x+lx,h*.78,z+lz]
    b.pole(0x8a5a3c,[x,0,z],top,.2,.13,7)
    for(const k of [0,1,2]){
      const a=rng()*TAU,end=[top[0]+Math.cos(a)*h*.18,top[1]+h*.07,top[2]+Math.sin(a)*h*.18]
      b.pole(0x7a4f35,top,end,.08,.05,5)
    }
    const greens=[0x3f6e3c,0x4a7a3f,0x355f36,0x56843f]
    const crown=[top[0],top[1]+h*.1,top[2]]
    for(let j=0;j<9;j++){
      const a=j*2.4+rng()*.5,d=j?h*(.12+rng()*.2):0
      const c=[top[0]+d*Math.cos(a),top[1]+h*(.1+rng()*.06)-d*.15,top[2]+d*Math.sin(a)]
      const r=[h*(.17+rng()*.06),h*.07,h*(.16+rng()*.06)]
      if(b.foliage){
        // Dark core so the crown never looks hollow, then photo tufts around it.
        if(j<3)b.oval(0x2c4a2a,c[0],c[1]-r[1]*.3,c[2],r[0]*.6,r[1]*.6,r[2]*.6,a,0,0,1)
        canopyCards(b.foliage,[0xe4f0dc,0xd2e2c8,0xc4d6bc][j%3],c,r,'pine',crown,rng)
      }else b.oval(greens[j%4],c[0],c[1],c[2],r[0],r[1],r[2],a,0,0,1)
    }
    return
  }
  b.pole(0x8f6a4b,[x,0,z],[x,h*.45,z],.17,.13,6)
  for(const k of [0,1,2]){
    const a=k*2.1+rng(),end=[x+Math.cos(a)*h*.16,h*.62,z+Math.sin(a)*h*.16]
    b.pole(0x86624a,[x,h*.42,z],end,.08,.05,5)
  }
  const greens=[0x7ea648,0x6d9a43,0x8fb24f,0x5f8f3e]
  const crown=[x,h*.74,z]
  for(let j=0;j<7;j++){
    const a=j*2.4+rng()*.4,d=j?h*(.14+rng()*.1):0,y=h*(.7+(j%3)*.06+rng()*.05)
    const c=[x+d*Math.cos(a),y,z+d*Math.sin(a)],r=[h*(.17+rng()*.05),h*(.15+rng()*.05),h*(.17+rng()*.05)]
    if(b.foliage){
      if(j<2)b.oval(0x3d5a2c,c[0],c[1],c[2],r[0]*.62,r[1]*.62,r[2]*.62,a,.1,.05,1)
      canopyCards(b.foliage,[0xffffff,0xeef6e2,0xdce8cc][j%3],c,r,'leaf',crown,rng)
    }else b.oval(greens[(j+Math.floor(rng()*2))%4],c[0],c[1],c[2],r[0],r[1],r[2],a,.1,.05,1)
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
