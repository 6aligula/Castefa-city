/**
 * Geografía del juego: proyección de coordenadas, línea de costa, paseo,
 * dunas, pistas, puntos de interés y colisiones (Solids). Módulo sin DOM.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Las
 * posiciones de las pistas están ligadas a OSM y las comprueba
 * test/world.test.js.
 */
import { clamp, mix } from './shapes.js'

// Local tangent plane at El Péndulo, reduced scale for an arcade walking/driving pace.
export const bounds = {west:-1020,east:1050,north:-1280}
const coast = [[-1400,66],[-1070,54],[-790,47],[-450,43],[-35,42],[140,42],[410,46],[740,47],[950,48],[1400,36]]
const front = [[-1400,27],[-1060,19],[-870,14],[-650,10],[-530,12],[-480,8],[-390,15],[-320,16],[-285,11],[-212,15],[-158,20],[-122,16],[13,16],[120,11],[160,15],[225,12],[290,17],[374,5],[650,5],[820,7],[905,10],[1040,9],[1400,3]]
function curve(pts,x){
  for(let i=1;i<pts.length;i++){
    const [x0,z0]=pts[i-1],[x1,z1]=pts[i]
    if(x<=x1)return mix(z0,z1,clamp((x-x0)/(x1-x0),0,1))
  }
  return pts.at(-1)[1]
}
export const shore=x=>curve(coast,x)
export const walkZ=x=>curve(front,x)
/** Máximo que se puede adentrar a pie en el mar desde la orilla, m. */
export const WADE=9
/**
 * Profundidad del agua a pie: la playa de Castelldefels baja suave, unos
 * 13 cm por metro en el juego, hasta cubrir por la cintura. 0 en seco.
 */
export const waterDepth=(x,z)=>clamp((z-shore(x)-.3)*.13,0,.95)
// Fenced dunes between the slab promenade and the open sand. They stay shallow
// in front of El Péndulo and the volleyball courts, as on Lluminetes beach.
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
export function duneZ(x){
  const open=clamp((shore(x)-walkZ(x))*.38,4,14)
  const hero=smooth((x+118)/22)*smooth((40-x)/22)
  return walkZ(x)+mix(open,4.3,hero)
}
export const COURT={x:-22,z:26,angle:Math.PI/2}
export const courts=Array.from({length:4},(_,i)=>({...COURT,x:COURT.x-i*22}))
export function nearestCourt(pos){
  return courts.reduce((best,court)=>dist(pos,court)<dist(pos,best)?court:best)
}
export const spawn={x:10.4,z:25.65,yaw:-Math.PI/2-.105}
export const plaza={x:268,z:-951}
export const castle={x:304,z:-1189}
export const parkCar={x:-1,z:-23.5,yaw:-1.47}
/** Tractor con pala aparcado en la arena, al este de El Péndulo, mirando a Barcelona. */
export const parkTractor={x:27,z:31,yaw:Math.PI/2}

/** Lon/lat → metros del juego, con la playa comprimida en profundidad. */
export function project([lon,lat]){
  const x = (lon-1.97134)*83700*.56
  let z = (41.2652-lat)*111100*.56
  if(z>walkZ(x))z=walkZ(x)+(z-walkZ(x))*.41
  return [x,z]
}
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function segmentDistance(x,z,[x1,z1],[x2,z2]){
  const dx=x2-x1,dz=z2-z1
  const t=clamp(((x-x1)*dx+(z-z1)*dz)/(dx*dx+dz*dz||1),0,1)
  return Math.hypot(x-x1-t*dx,z-z1-t*dz)
}
export function inside(x,z,p){
  let odd=false
  for(let i=0,k=p.length-1;i<p.length;k=i++){
    const [a,b]=p[i],[c,d]=p[k]
    if((b>z)!=(d>z) && x<(c-a)*(z-b)/(d-b)+a)odd=!odd
  }
  return odd
}
export function rect(x,z,w,d,a=0){
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[x+Math.cos(a)*u*w/2+Math.sin(a)*v*d/2,z-Math.sin(a)*u*w/2+Math.cos(a)*v*d/2])
}
/**
 * Colisiones en planta: polígonos con altura indexados en celdas de 16 m.
 * Tipos: building (también bloquea la cámara), tree, net, pole, rail…
 */
export class Solids {
  cells=new Map()
  insert(poly,height=20,type='building'){
    const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1])
    const b={poly,height,type,x1:Math.min(...xs),x2:Math.max(...xs),z1:Math.min(...zs),z2:Math.max(...zs)}
    for(let i=Math.floor((b.x1-3)/16);i<=Math.floor((b.x2+3)/16);i++)
      for(let j=Math.floor((b.z1-3)/16);j<=Math.floor((b.z2+3)/16);j++){
        const key=i*10000+j
        if(!this.cells.has(key))this.cells.set(key,[])
        this.cells.get(key).push(b)
      }
  }
  box(x,z,w,d,a=0,h,type){this.insert(rect(x,z,w,d,a),h,type)}
  blocked(x,z,r=.29,y=0,camera=false) {
    const cell=this.cells.get(Math.floor(x/16)*10000+Math.floor(z/16))
    if(!cell)return false
    for(const {poly:p,height,type,x1,x2,z1,z2} of cell) {
      if(x<x1-r||x>x2+r||z<z1-r||z>z2+r||y>height||camera&&type!=='building')continue
      if(inside(x,z,p))return true
      for(let i=0;i<p.length;i++) if(segmentDistance(x,z,p[i],p[(i+1)%p.length])<r)return true
    }
    return false
  }
}
/** Proyecta los datos OSM y descarta lo que queda fuera del mapa jugable. */
export function parseGeo(data){
  const out={}
  for(const key of ['buildings','roads','water','rails','parks','pitches','plazas']){
    out[key]=(data[key]||[]).map(item=>{
      let p=item.p.map(project)
      if(!p.length)return null
      const xs=p.map(q=>q[0]),zs=p.map(q=>q[1])
      const x1=Math.min(...xs),x2=Math.max(...xs),z1=Math.min(...zs),z2=Math.max(...zs)
      if(x1>bounds.east+170||x2<bounds.west-170||z2<bounds.north-220||z1>80)return null
      return {...item,p,x:(x1+x2)/2,z:(z1+z2)/2,w:x2-x1,d:z2-z1}
    }).filter(Boolean)
  }
  return out
}
export const widths={motorway:8,trunk:7,primary:7,secondary:6.5,tertiary:6.2,residential:5.25,living_street:4.7,service:3.5,pedestrian:4,footway:1.55,cycleway:1.8,path:1.2,steps:1.8,track:2.5}
export const roadWidth=type=>widths[type]||4.5
