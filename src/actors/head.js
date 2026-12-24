/**
 * Anatomía facial en metros. Las cuencas, los pómulos, la nariz, el mentón
 * y la mandíbula salen de una única superficie continua, mirando hacia +Z.
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 * El cuero cabelludo y los mechones de hair.js comparten perfil y escala.
 */
import * as THREE from 'three'
import { TAU, sin, cos, ink, white, navy } from './mesh.js'

/** Pivote de la cabeza en la base de la mandíbula y su escala corporal. */
export const HEAD_SCALE = .88, HEAD_PIVOT = [0, 1.52, .03]
const sclera = 0xdcd6cb, pupil = 0x160f0b, glint = 0xfff7e9, crease = 0x542a20
const irises = [0x553320, 0x744922, 0x406474, 0x5e6f4a, 0x3a2418, 0x82623b]
const tmp = new THREE.Color(), lipTone = new THREE.Color(0xa74342), shadowTone = new THREE.Color(0x491e17)

/** El tono de labios parte del de la piel de la persona. */
export const lipColor = skin => tmp.set(skin).lerp(lipTone, .43).getHex()
/** Se reserva un bit del color de cara para marcar la zona con barba. */
export const beardTone = skin => skin ^ 1
/** Color del pliegue de párpado y el interior de la oreja. */
export const lidColor = skin => tmp.set(skin).lerp(shadowTone, .23).getHex()

/**
 * Clasificador de colores para Shapes.kindOf. 0 tela, 1 piel, 2 pelo, 3 brillo,
 * 4 piel con barba de pocos días.
 * @param {number} skin tono de piel
 * @param {number} hair tono del pelo
 */
export function surfaceKinds(skin, hair) {
  const skinSet = new Set([skin, lipColor(skin), lidColor(skin), crease])
  const gloss = new Set([sclera, ink, ...irises, pupil, glint])
  return tint => skinSet.has(tint) ? 1 : tint === beardTone(skin) ? 4 : tint === hair ? 2 : gloss.has(tint) ? 3 : 0
}

const bell = x => Math.exp(-x*x)
function smooth(t) {
  const x = Math.max(0, Math.min(1, t))
  return x*x*(3-2*x)
}
const mix = (a,b,t) => a+(b-a)*t
const seq = (n, fn) => Array.from({length:n}, (_,i) => fn(i))
const build = id => id % 4 === 1 || id % 4 === 2

// Altura, anchura media, puntos más adelantado y retrasado de cada sección.
const profile = [
  [1.518, .016, .093, .057], [1.522, .028, .103, .034], [1.529, .041, .109, .004],
  [1.538, .057, .11, -.026], [1.55, .068, .106, -.046], [1.56, .074, .109, -.06],
  [1.573, .077, .112, -.071], [1.585, .079, .112, -.082], [1.594, .08, .11, -.087],
  [1.606, .081, .108, -.09], [1.625, .085, .108, -.096], [1.642, .085, .107, -.1],
  [1.661, .086, .11, -.103], [1.678, .086, .113, -.104], [1.699, .085, .11, -.102],
  [1.72, .084, .104, -.098], [1.738, .08, .093, -.092], [1.754, .074, .08, -.084],
  [1.769, .061, .067, -.067], [1.779, .044, .044, -.048], [1.785, .021, .015, -.026]
]

function section(y) {
  let i=0
  while(i<profile.length-2 && profile[i+1][0]<y)i++
  const a=profile[i],b=profile[i+1]
  return a.map((v,k)=>mix(v,b[k], Math.min(1,Math.max(0,(y-a[0])/(b[0]-a[0])))))
}

// El mismo relieve se evalúa bajo el párpado, el labio y la ceja. Así
// reaccionan a los rasgos propios de la cara sin flotar sobre la piel.
function anatomy(id) {
  const slim=build(id)
  const wide=1+((id*7)%5-2)*.014-(slim?.025:0)
  const jaw=1+((id*3)%5-2)*.025-(slim ? .102 : -.023)
  const eyeX=.035+((id*13)%5-2)*.001
  const nose=1+((id*5)%9-4)*.027-(slim?.1:0)
  function width(y,w) {return w*mix(jaw,wide,smooth((y-1.534)/.08))}
  function depth(x,y,row=section(y)) {
    const [,w,f,b]=row,u=Math.min(1,Math.abs(x)/width(y,w)),a=Math.abs(x)
    const plane=Math.sqrt(1-u*u)
    const orbit=bell((a-eyeX)/.022)
    const socket=orbit*(.009*bell((y-1.641)/.013)-.005*bell((y-1.662)/.009))
    const cheek=.006*bell((a-.055)/.026)*bell((y-1.62)/.023)
    const jawPlane=.004*bell((a-.045)/.02)*bell((y-1.551)/.019)
    const bridge=.0155*bell(x/.011)*bell((y-1.621)/.032)
    const tip=.0175*bell(x/.013)*bell((y-1.606)/.011)
    const wing=.012*bell((a-.014)/.007)*bell((y-1.602)/.007)
    const noseDepth=(bridge+tip+wing)*nose*smooth((y-1.591)/.011)
    const philtrum=.002*bell((a-.004)/.0025)*bell((y-1.589)/.008)
    const flat=1+.2*u*u*bell((y-1.622)/.107)
    return (f+b)*.5+plane*((f-b)*.5*flat+cheek+philtrum+jawPlane-socket+noseDepth)
  }
  return {depth,width,eyeX,slim}
}

function skull(g,tint,face) {
  const fine=g.detail>1
  const heights=fine ? [...profile.map(r=>r[0]),1.565,1.581,1.598,1.601,1.604,1.61,1.616,1.632,1.637,1.647,1.653,1.668].sort((a,b)=>a-b)
    : [1.518,1.53,1.55,1.58,1.596,1.606,1.623,1.642,1.664,1.7,1.748,1.779]
  const front=fine?[0,.045,.089,.133,.18,.22,.28,.34,.405,.48,.56,.64,.73,.81,.89,.965,1]:[0,.13,.36,.6,.87,1]
  const side=[...front.slice(1).reverse().map(v=>-v),...front]
  const back=fine?12:6
  g.join(tint,heights.map(y=>{
    const row=section(y),[,w,f,b]=row,rx=face.width(y,w)
    return [
      ...side.map(u=>[u*rx,y,face.depth(u*rx,y,row)]),
      ...seq(back-1,k=>{
        const t=Math.PI*(k+1)/back
        return [cos(t)*rx,y,(f+b)*.5-(f-b)*.5*sin(t)]
      })
    ]
  }))
}

// Bandas curvas sobre la cara, ordenadas de izquierda a derecha.
function band(g, tint, n, point) {
  let prev=point(-1)
  for(let i=1;i<=n;i++){
    const next=point(2*i/n-1)
    for(let k=1;k<next.length;k++)g.face(tint[k-1],prev[k-1],next[k-1],next[k],prev[k])
    prev=next
  }
}

function eye(g,id,skin,hair,face,s) {
  const fine=g.detail>1, {depth,eyeX,slim}=face
  const x=s*eyeX, y=1.642, w=.017
  const axis=t=>y+s*t*.0018
  const open=(slim ? .0063 : .0055)+.00031*((id*3)%4)
  const lid=t=>open*Math.pow(Math.max(.003,1-t*t),.75)
  const z=(t,h)=>depth(x+t*w,h)+.0018+.006*(1-t*t)*bell((h-y)/.011)
  const at=(t,h,offset=0)=>[x+t*w,h,z(t,h)+offset]
  band(g,[lidColor(skin),sclera,sclera,hair,skin,lidColor(skin)],fine?16:6,t=>{
    const lo=axis(t)-lid(t)*.67,hi=axis(t)+lid(t), taper=.22+.78*(1-t*t)
    return [at(t,lo-.0025*taper,-.00075),at(t,lo),at(t,axis(t)),at(t,hi),
      at(t,hi+(slim?.0017:.0011)*taper,.0007),at(t,hi+.0042*taper),at(t,hi+.0053*taper,-.00065)]
  })
  // Iris recortado por los dos párpados. Limbo oscuro, pupila y reflejo.
  const iris=irises[id%irises.length],r=.00655
  const disc=(color,radius,dz,dx=0,dy=0)=>{
    g.face(color,...seq(fine?20:9,k=>{
      const a=TAU*k/(fine?20:9),t=(cos(a)*radius+dx)/w
      const h=Math.max(axis(t)-lid(t)*.65,Math.min(axis(t)+lid(t),y+.00085+sin(a)*radius+dy))
      return at(t,h,dz)
    }))
  }
  disc(pupil,r,.0016)
  disc(iris,r*.87,.0019)
  disc(pupil,r*.45,.0022)
  if(fine)disc(glint,.00091,.00232,-.002,.002)
  band(g,[hair],fine?10:4,t=>{
    const u=s*t,xx=x+t*.024
    const h=1.663+.0044*bell((u-.24)/.78)-.0027*u*u+((id%3)-1)*.0008
    const thick=(slim?.0029:.0043)*(1-.5*u)*(1-.65*u*u)
    return [[xx,h-thick*.5,depth(xx,h-thick*.5)+.0013],[xx,h+thick*.5,depth(xx,h+thick*.5)+.0013]]
  })
}

function mouth(g,id,skin,face){
  const w=.025+(id%4)*.0006, lip=lipColor(skin)
  band(g,[lip,lip,crease,lip,lip],g.detail>1?18:6,t=>{
    const x=t*w, r=Math.max(.02,1-t*t),h=1.57+.00165*t*t-.0005*bell(t/.22)+.0005*t
    const p=(dy,dz)=>[x,h+dy,face.depth(x,h+dy)+dz*r+.00078]
    const upper=r*(.0058+.0024*bell((Math.abs(t)-.27)/.17))
    return [p(-.008*r,0),p(-.004*r,.0036),p(-.0006*r,.0028),
      p(.0006*r,.0028),p(upper*.55,.0041),p(upper,0)]
  })
}

function ear(g,s,skin,face){
  const x=s*face.width(1.631,.085)
  g.loft(skin,[[1.592,.004,.007,x,.003],[1.6,.007,.012,x+s*.002,.002],
    [1.624,.009,.017,x+s*.005,-.004],[1.648,.008,.015,x+s*.006,-.009],
    [1.655,.004,.009,x+s*.006,-.011]],5)
  if(g.detail>1){
    g.loft(lidColor(skin),[[1.603,.002,.003,x+s*.009,.001],[1.619,.003,.008,x+s*.012,-.003],
      [1.639,.003,.009,x+s*.013,-.009],[1.646,.001,.005,x+s*.013,-.009]],5)
    g.rod(skin,[x+s*.014,1.611,.002],[x+s*.015,1.637,-.006],.0024,4,.0016)
  }
}

/**
 * Perfil elipsoidal del pelo. Su línea inferior recorre frente, sienes,
 * orejas y nuca. La parte alta varía con la raya y el volumen de cada corte.
 * @param {number} id identidad
 * @param {boolean} long recogido
 * @param {number} a azimut
 * @param {number} t recorrido de la coronilla a la raíz del contorno, 0–1
 */
export function scalp(id,long,a,t) {
  const c=cos(a), s=sin(a), style=long?3:id%3
  const front=Math.max(c,0),back=Math.max(-c,0)
  const widow=.004*bell(s/.27)*front
  const sideburn=.024*bell((c-.27)/.1)
  const hairline=1.655+.06*smooth(front*1.06)-sideburn-.097*smooth(back*1.08)-widow+.003*sin(a*8+id)
  const length=[.014,.005,.009,.006][style]
  const crest=front*length*(1+.33*s)*sin(t*Math.PI)
  const top=1.788+length*.9
  const y=top-(top-hairline)*(1-cos(t*Math.PI/2))
  const [,w,f,b]=section(Math.min(y,1.784))
  const fade=y>1.764?Math.sqrt(Math.max(.0005,(top-y)/(top-1.764))):1
  const radius=(y>1.764 ? .066 : w)+.007+crest
  const lo=y>1.764 ? -.072 : b,hi=y>1.764 ? .074 : f
  return [(radius*fade*s)+crest*s-.004*(1-t),y,fade*c*((hi-lo)*.5+.009+crest)+(hi+lo)*.5]
}

function hairBase(g,id,hair,long,cap) {
  const n=g.detail>1?36:14,rows=g.detail>1?13:7
  const rings=seq(rows,k=>seq(n,j=>scalp(id,long,j*TAU/n,1-k/(rows-1))))
  g.join(hair,rings,false)
  g.face(hair,...rings.at(-1))
  // La banda interior cierra la línea del pelo contra el cráneo.
  const rim=rings[0]
  g.join(hair,[rim.map(([x,y,z])=>[x*.79,y+.005,z*.79]),rim],false)
  if(cap){
    g.loft(white,[[1.689,.102,.117],[1.744,.103,.119],[1.775,.09,.1],[1.8,.061,.064],[1.806,.024,.026]],10)
    g.loft(navy,[[1.688,.081,.05,0,.142],[1.696,.084,.055,0,.14]],10)
  }
  if(long){
    g.loft(hair,[[1.39,.015,.022,.021,-.131],[1.45,.034,.033,.009,-.15],
      [1.558,.038,.038,-.012,-.142],[1.615,.025,.025,-.009,-.125],[1.671,.044,.038,0,-.099]])
    g.rod(0x8c2935,[-.008,1.613,-.129],[-.008,1.623,-.119],.027,6)
  }
}

/**
 * Forma la cabeza sobre el hueso seleccionado y aplica la escala corporal.
 * @param {import('./mesh.js').Shapes} g constructor
 * @param {number} id semilla
 * @param {number} skin tono de piel
 * @param {number} hair tono de pelo
 * @param {boolean} longHair recogido
 * @param {boolean} [beard] barba corta
 * @param {boolean} [bald] calvo: el cuero cabelludo es piel y no hay gorra
 */
export function head(g,id,skin,hair,longHair,beard=false,bald=false){
  const start=g.positions.length
  const face=anatomy(id)
  skull(g,beard?beardTone(skin):skin,face)
  mouth(g,id,skin,face)
  const shades=id%4===2||id%7===5
  for(const s of [-1,1]){
    ear(g,s,skin,face)
    if(g.detail>1){
      const x=s*.0107,y=1.5996
      g.face(crease,...seq(10,i=>{
        const a=i*TAU/10,u=x+.0036*cos(a),v=y+.0011*sin(a)+s*.00084*cos(a)
        return [u,v,face.depth(u,v)+.0015]
      }))
    }
    if(shades){
      g.loft(ink,[[1.624,.019,.004,s*.036,.121],[1.63,.028,.005,s*.036,.122],
        [1.646,.031,.006,s*.036,.124],[1.658,.029,.005,s*.036,.124]],8)
      g.rod(ink,[s*.066,1.652,.123],[s*.093,1.643,-.008],.0021,4)
    }else eye(g,id,skin,hair,face,s)
  }
  if(shades)g.rod(ink,[-.008,1.652,.13],[.008,1.652,.13],.0023,4)
  hairBase(g,id,bald?skin:hair,longHair&&!bald,id%6===4&&!bald)
  for(let i=start;i<g.positions.length;i++){
    const p=HEAD_PIVOT[i%3]
    g.positions[i]=p+(g.positions[i]-p)*HEAD_SCALE
  }
}
