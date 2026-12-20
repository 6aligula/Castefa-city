/**
 * Ciudad a partir de OpenStreetMap: edificios extruidos con plantas del
 * Catastro (levels.json), calles, parques, plazas y vías.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Antes de
 * cambiar una calle o un edificio, consulta el Catastro, la web del
 * Ayuntamiento de Castelldefels y Google Maps / Street View. Los datos se
 * regeneran con geo/extract.py; no los edites a mano.
 */
import * as T from 'three'
import {Batch,random,paint,label,TAU} from './shapes.js'
import {walkZ,inside,roadWidth,segmentDistance} from './geography.js'
import {asphalt,panot,stucco,lawn} from './surfaces.js'

function facade(){
  const map=paint(768,512,(g,w,h)=>{
    const fill=(c,...a)=>{g.fillStyle=c;g.fillRect(...a)}
    const rand=random(6)
    for(let i=0;i<6;i++)for(let j=0;j<4;j++){
      g.save();g.translate(i*128,j*128)
      const l=(i+j)%3===1?25:31,r=128-2*l
      fill('#fffcf8',0,0,128,128)
      fill('#e2dacf',0,0,128,8)
      fill('#f1ece3',0,8,128,4)
      fill('#ffffff',0,124,128,4)
      fill('#ded9d1',l-5,25,r+10,78)
      fill('#fffefa',l-4,21,r+8,78)
      fill('#385467',l,24,r,70)
      const grad=g.createLinearGradient(0,25,0,96)
      grad.addColorStop(0,'#548798');grad.addColorStop(.82,'#a8c7cd');grad.addColorStop(1,'#78969a')
      fill(grad,l+4,30,r-8,63)
      g.beginPath();g.moveTo(l+3,88);g.lineTo(l+3,72);g.lineTo(119-l,31);g.lineTo(125-l,31);g.fillStyle='#cee9f080';g.fill()
      fill('#eff2e7',62,25,4,71)
      if(rand()<.4){
        const off=Math.floor(2+rand()*12)
        for(let k=0;k<off;k++)fill('#eae4df',l+1,25+k*4,r-2,3.8)
      }
      fill('#b4b1ac',l-5,98,r+11,6)
      fill('#fffefa',l-7,94,r+14,6)
      if((i+j)%3===0){
        fill('#344659',l-10,74,r+20,3)
        for(let x=l-10;x<139-l;x+=9)fill('#384653',x,74,2,24)
      }
      if((i+j)%5===0){
        for(let k=0;k<10;k++)fill(k%2?'#fdefd0':'#468c83',l-7+k*(r+14)/10,18,(r+14)/10+1,17)
      }
      g.restore()
    }
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  return new T.MeshLambertMaterial({map,side:T.DoubleSide,vertexColors:true})
}
const walls=[0xfff6df,0xf2bc9e,0xfcdbb0,0xfffff8,0xf1d3bf,0xe4c6a9,0xfffcf6,0xf9eed6,0xf1b491,0xffe6c6]
const roof=[0xb96c47,0xd78a58,0xb85b42,0xdab59b,0xe9ded2]
const skipBuildings=new Set([221573938,350278938,719044028,222860555,715742264,722961009])
function ring(p){
  const [a,b]=p.at(-1)
  return p[0][0]===a&&p[0][1]===b?p.slice(0,-1):p
}
function flat(batch,pts,c,y){
  const p=ring(pts)
  if(p.length<3)return
  const indices=T.ShapeUtils.triangulateShape(p.map(([x,z])=>new T.Vector2(x,z)),[])
  const coords=p.map(([x,z])=>[x,y,z])
  for(const [a,b,d] of indices)batch.face(c,coords[a],coords[d],coords[b])
}

function building(b,f,o){
  const rng=random(o.id)
  const p=ring(o.p),h=o.h, col=walls[Math.floor(rng()*walls.length)]
  const u0=Math.floor(rng()*6),v0=Math.floor(rng()*4)
  flat(b,p,roof[Math.floor(rng()*roof.length)],h)
  const orientation=T.ShapeUtils.isClockWise(p.map(([x,z])=>new T.Vector2(x,z)))?1:-1
  for(let i=0;i<p.length;i++){
    const [x,z]=p[i],[X,Z]=p[(i+1)%p.length]
    const len=Math.hypot(X-x,Z-z)
    if(len<.02)continue
    const a=[x,-.06,z],d=[X,-.06,Z],g=[X,h,Z],j=[x,h,z]
    if(len<1.6){b.face(col,a,d,g,j);continue}
    const u1=u0+Math.max(1,Math.round(len/3.45))
    f.face(col,a,d,g,j,[u0/6,v0/4,u1/6,v0/4,u1/6,(v0+o.floors)/4,u0/6,(v0+o.floors)/4])
    if(len<3.6)continue
    const centerX=(x+X)/2,centerZ=(z+Z)/2
    const angle=Math.atan2(z-Z,X-x),dx=Math.sin(angle)*orientation,dz=Math.cos(angle)*orientation
    const box=(c,y,w,t,depth,off)=>b.box(c,centerX+dx*off,y,centerZ+dz*off,w,t,depth,angle)
    box(0xf9f3e7,h,len+.15,.21,.33,0)
    if(len>5.5 && o.floors>1 && rng()<.56){
      for(let k=1;k<Math.min(7,o.floors);k++){
        const w=Math.min(len-1.6,12.5)
        box(0xf5ebd6,k*2.9,w,.19,1.3,.52)
        box(0xece3d5,k*2.9+.43,w,.66,.15,1.09)
        box(0x456062,k*2.9+.79,w,.08,.19,1.09)
        if(k===1||rng()<.35){
          const awning=rng()<.5?0x46a496:0xee9264
          box(awning,k*2.9+2.32,w*.94,.11,1.6,.69)
          box(awning,k*2.9+2.2,w*.94,.24,.1,1.44)
        }
      }
    }
    if(len>=4.2&&rng()<.68){
      box(0xeae3d8,1.19,1.58,2.4,.15,0)
      box(0x384b4c,1.1,1.26,2.24,.15,.06)
      box(0x799499,1.42,.97,1.27,.1,.12)
    }
    // Parapet of the flat roof terrace (terrat), the norm in Catalan blocks.
    if(o.floors>1)box(col,h+.5,len+.1,.9,.2,-.1)
  }
  if(o.floors>1)rooftop(b,o,p,h,rng)
}

/**
 * Azotea transitable: caseta de escalera, aparatos de aire acondicionado,
 * antenas de televisión, depósitos de agua y placas solares, como en los
 * bloques de pisos de la costa (Street View de Castelldefels, 2026).
 */
function rooftop(b,o,p,h,rng){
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
function tree(b,x,z,h,rng){
  const pine=rng()<.44
  if(pine){
    const lx=(rng()-.5)*h*.22,lz=(rng()-.5)*h*.22,top=[x+lx,h*.78,z+lz]
    b.pole(0x8a5a3c,[x,0,z],top,.2,.13,7)
    for(const k of [0,1,2]){
      const a=rng()*TAU,end=[top[0]+Math.cos(a)*h*.18,top[1]+h*.07,top[2]+Math.sin(a)*h*.18]
      b.pole(0x7a4f35,top,end,.08,.05,5)
    }
    const greens=[0x3f6e3c,0x4a7a3f,0x355f36,0x56843f]
    for(let j=0;j<9;j++){
      const a=j*2.4+rng()*.5,d=j?h*(.12+rng()*.2):0
      b.oval(greens[j%4],top[0]+d*Math.cos(a),top[1]+h*(.1+rng()*.06)-d*.15,top[2]+d*Math.sin(a),h*(.17+rng()*.06),h*.07,h*(.16+rng()*.06),a,0,0,1)
    }
    return
  }
  b.pole(0x8f6a4b,[x,0,z],[x,h*.45,z],.17,.13,6)
  for(const k of [0,1,2]){
    const a=k*2.1+rng(),end=[x+Math.cos(a)*h*.16,h*.62,z+Math.sin(a)*h*.16]
    b.pole(0x86624a,[x,h*.42,z],end,.08,.05,5)
  }
  const greens=[0x7ea648,0x6d9a43,0x8fb24f,0x5f8f3e]
  for(let j=0;j<7;j++){
    const a=j*2.4+rng()*.4,d=j?h*(.14+rng()*.1):0,y=h*(.7+(j%3)*.06+rng()*.05)
    b.oval(greens[(j+Math.floor(rng()*2))%4],x+d*Math.cos(a),y,z+d*Math.sin(a),h*(.17+rng()*.05),h*(.15+rng()*.05),h*(.17+rng()*.05),a,.1,.05,1)
  }
}
function strip(b,a,d,w,c,h,off=0){
  const [x,z]=a,[X,Z]=d,dist=Math.hypot(X-x,Z-z)
  if(dist<.01)return
  const dx=(z-Z)/dist,dz=(X-x)/dist
  const pt=(A,B,u)=>[A+dx*(off+u),h,B+dz*(off+u)]
  b.face(c,pt(x,z,-w/2),pt(x,z,w/2),pt(X,Z,w/2),pt(X,Z,-w/2))
}
/**
 * Calle de OSM: calzada (Batch `tar`), aceras de panot (`pave`) y marcas
 * viales, farolas y árboles (`b`).
 */
function road(b,r,solids,tar,pave){
  const {p,type}=r,w=roadWidth(type),rng=random(r.id)
  const rail=type==='rail',drive=w>=4.5,roadway=drive||type==='service'
  const color=rail?0xa29580:roadway?0x6b6d71:type==='cycleway'?0xb8775a:0xd9d2c4
  const surface=rail||type==='cycleway'?b:roadway?tar:pave
  const y=rail?.044:roadway?.016:.002
  for(let k=1;k<p.length;k++){
    const a=p[k-1],d=p[k],x=d[0],z=d[1],dx=d[0]-a[0],dz=d[1]-a[1]
    if(z>walkZ(x)-2&&a[1]>walkZ(a[0])-2)continue
    const len=Math.hypot(dx,dz)
    if(len<.03)continue
    if(rail){
      strip(b,a,d,3,color,.012)
      for(const sign of [-1,1])strip(b,a,d,.13,0x505054,y,.85*sign)
      continue
    }
    if(drive){
      strip(pave,a,d,w+2.8,0xcfccc4,-.017)
      for(const [cx,cz] of [a,d]){
        for(let j=0;j<10;j++){
          const edge=t=>[cx+(w/2+1.4)*Math.sin(t),-.017,cz+(w/2+1.4)*Math.cos(t)]
          pave.face(0xcfccc4,[cx,-.017,cz],edge(j*TAU/10),edge((j+1)*TAU/10))
        }
      }
    }
    strip(surface,a,d,w,color,y)
    if(k<p.length-1||drive){
      for(let j=0;j<8;j++){
        const theta=j*TAU/8,edge=t=>[x+w*.5*Math.sin(t),y,z+w*.5*Math.cos(t)]
        surface.face(color,[x,y,z],edge(theta),edge(theta+TAU/8))
      }
    }
    if(!drive||len<6)continue
    const fx=dx/len,fz=dz/len
    const point=(v,t=0)=>[a[0]+fx*v-fz*t,a[1]+fz*v+fx*t]
    if(w>5.5){
      for(let v=2.8;v+1.6<len;v+=5)strip(b,point(v),point(v+1.65),.115,0xf5eedd,.023)
      for(const side of [-1,1])strip(b,point(2),point(len-2),.083,0xf9ebcc,.022,(w*.5-.25)*side)
    }
    if(len>17&&k===1){
      for(let t=-w*.5+.7;t<w*.5-.3;t+=.78)strip(b,point(3.2,t),point(5.2,t),.37,0xf5f2e5,.026)
    }
    if(w>=5.2&&len>30&&rng()<.7)bins(b,point,len,w,rng,solids,fx,fz)
    for(let v=7;v<len-4;v+=12){
      const side=rng()<.5?-1:1
      const [tx,tz]=point(v,(w*.5+1)*side)
      if(tz>-19&&Math.abs(tx)<25||solids.blocked(tx,tz,.5)||Math.hypot(tx-268,tz+951)<23)continue
      if(rng()<.34){
        b.cyl(0x415159,tx,2.47,tz,.087,4.92,.055,6)
        b.box(0x42545a,tx,4.94,tz,.32,.13,1.3,Math.atan2(-fz,fx))
      }else tree(b,tx,tz,3.9+rng()*3.5,rng)
    }
  }
}

// Bins are inserted once into the collision grid even if a cell is rebuilt.
const placedBins=new Set()
/**
 * Isla de contenedores de recogida selectiva junto al bordillo: resto
 * (gris), envases (amarillo), papel (azul), orgánico (marrón) y el iglú del
 * vidrio (verde), como en las calles de Castelldefels.
 */
function bins(b,point,len,w,rng,solids,fx,fz){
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
}

function square(group,b){
  const rng=random(129)
  for(const [x,z] of [[266,-970],[257,-951],[262,-941],[272,-944],[280,-950],[276,-963]]){
    tree(b,x,z,rng()*2+5,rng)
    b.cyl(0xc3b19c,x,.21,z,1.1,.42,1.1,12)
    b.cyl(0x88af54,x,.42,z,.98,.12,.98,12)
    b.cyl(0x425861,x+1.6,2.1,z,.082,4.2,.047)
    b.oval(0xffefd0,x+1.6,4.34,z,.26,.4,.26)
  }
  for(const [x,z,txt,a] of [[7.35,-14,'AV. DELS BANYS',0],[-10,-19,'RIBERA DE SANT PERE',Math.PI],[267,-939,"PLAÇA DE L’ESGLÉSIA",Math.PI],[-7,-55,'PASSEIG MARÍTIM',0]]){
    b.cyl(0x415553,x,1.4,z,.047,2.8)
    label(group,txt,x,2.59,z+.07*Math.cos(a),2.85,.47,a,'#f8f6df','#1e6675')
  }
}

/**
 * Construye la ciudad desde los datos OSM ya proyectados.
 * @returns {(x:number,z:number)=>void} muestra u oculta bloques según el jugador
 */
export function buildCity(scene,geo,levels,solids){
  const size=95,cells=new Map(),mat=stucco(facade()),tarMat=asphalt(),paveMat=panot(),lawnMat=lawn()
  const cellFor=(x,z)=>{
    const i=Math.floor(x/size),j=Math.floor(z/size),key=i*10000+j
    if(!cells.has(key))cells.set(key,{x:(i+.5)*size,z:(j+.5)*size,roads:[],buildings:[],land:[]})
    return cells.get(key)
  }
  for(const o of geo.buildings){
    if(skipBuildings.has(o.id)||o.z>walkZ(o.x)-1||o.w*o.d<1)continue
    o.floors=Math.min(13,o.levels||levels[o.id]||(o.type==='hotel'?5:1+Math.abs(o.id)%4))
    o.h=o.floors*2.9
    solids.insert(o.p,o.h)
    cellFor(o.x,o.z).buildings.push(o)
  }
  for(const r of [...geo.roads,...geo.rails]){
    // Split long ways across cells without cutting short intersections.
    for(let i=0;i<r.p.length-1;){
      const [x,z]=r.p[i]
      const cell=cellFor(x,z)
      let k=i+1
      while(k<r.p.length-1&&cellFor(...r.p[k])===cell)k++
      cell.roads.push({...r,p:r.p.slice(i,k+1)})
      i=k
    }
  }
  for(const o of [...geo.parks,...geo.pitches,...geo.water]){
    if(o.z>=walkZ(o.x)-2)continue
    o.water=geo.water.includes(o)
    if(o.water)solids.insert(o.p,5,'water')
    cellFor(o.x,o.z).land.push(o)
  }
  const sq=new Batch()
  square(scene,sq)
  for(const [x,z] of [[-20,4],[32,1],[-29,3],[38,6],[-8,-17],[-17,-18.5],[-31,-24.5],[-48,-21.5],[-38,-15.5]]){
    tree(sq,x,z,6,random(x))
  }
  for(let i=0;i<6;i++){
    const x=-14-i*8,z=-17.5+i*.53
    sq.box(0xc9a783,x,.21,z,3.8,.46,1.12,.062)
    for(let k=0;k<6;k++){
      sq.oval([0x6a9c49,0x37804c,0x88aa3c][k%3],x-1.6+k*.61,.62,z,.61,.53,.58,.1*k)
      for(let j=0;j<3;j++)sq.oval([0xf2506a,0xffcb43,0xf17e8e][i%3],x-1.6+k*.61+j*.08,1.01-.18*(j%2),z-.11-j*.14,.12,.125,.11)
    }
  }
  for(const [x,z] of [[-9,-25.9],[-27,-24.7],[-48,-24],[-68,-21.8]]){
    sq.cyl(0x435562,x,2.4,z,.087,4.8,.04)
    sq.box(0x364950,x,4.78,z,.12,.1,1.52)
    sq.box(0xfaf0d5,x,4.7,z+.48,.24,.1,.51)
  }
  // Stone borders and shrubs leave a clear approach to the castle garden.
  strip(sq,[307.55,-1149.2],[318,-1179],3.12,0xe6c79c,.008)
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const tx=309+i*1.78+s*2.35,tz=-1153-i*5+s*.828
      sq.box(0xdac0a0,tx,.175,tz,.89,.41,3,-.34)
      for(let j=0;j<7;j++){
        const d=j*.39-1.17
        sq.oval([0x566e3b,0x679342,0x87a955][j%3],tx+d*.34,.57,tz-d*.94,.52,.5,.5,j)
      }
    }
  }
  for(const [x,z,a] of [[263,-946,.8],[272,-959,2.1],[305,-1161,.12],[326,-1171,-.44]]){
    for(let i=0;i<5;i++){
      const f=i*.11-.22
      sq.box(0xba7a44,x+Math.sin(a)*f,.51,z+Math.cos(a)*f,2.25,.065,.09,a)
      sq.box(0xb27345,x-Math.sin(a)*.23,.6+i*.1,z-Math.cos(a)*.23,2.25,.075,.08,a)
    }
    for(const s of [-.87,.87])sq.box(0x44615d,x+s*Math.cos(a),.24,z-s*Math.sin(a),.1,.48,.41,a)
  }
  const pave=geo.plazas.find(o=>o.id===23028855)
  if(pave)flat(sq,pave.p,0xe7d7bc,-.01)
  for(let i=-13;i<=13;i++){
    const offset=i*1.25
    const a=offset*.69, c=offset*.72
    strip(sq,[265+a-6,-952-c-6],[265+a+6,-952-c+6],.042,0xbfab92,.021)
    strip(sq,[266+a-7,-952+c+7],[266+a+7,-952+c-7],.042,0xbfab92,.021)
  }
  sq.mesh(scene)
  function generate(cell){
    const g=cell.group=new T.Group(),b=new Batch(),walls=new Batch(),ground=new Batch(),tar=new Batch(),pave=new Batch(),grass=new Batch()
    for(const o of cell.land){
      const rng=random(o.id)
      flat(o.water?ground:grass,o.p,o.water?0x46afbf:0x9cc26b,-.033)
      if(o.water||['tennis','soccer','heath','scrub'].includes(o.type))continue
      for(let i=0;i<Math.min(125,o.w*o.d/49);i++){
        const x=o.x+(rng()-.5)*o.w,z=o.z+(rng()-.5)*o.d
        if(Math.abs(x)<40&&z>-27||Math.abs(x-315)<15&&z>-1183&&z<-1138||Math.hypot(x-266,z+952)<15)continue
        if(inside(x,z,o.p)&&!solids.blocked(x,z,.4)&&!cell.roads.some(r=>r.p.some((d,k)=>k&&segmentDistance(x,z,r.p[k-1],d)<roadWidth(r.type)/2+.3)))tree(b,x,z,4+rng()*3.5,rng)
      }
    }
    for(const o of cell.roads)road(ground,o,solids,tar,pave)
    for(const o of cell.buildings)building(b,walls,o)
    b.mesh(g)
    ground.mesh(g,undefined,true,true)
    tar.mesh(g,tarMat,false,true)
    pave.mesh(g,paveMat,false,true)
    grass.mesh(g,lawnMat,false,true)
    walls.mesh(g,mat)
    scene.add(g)
  }
  let px=1e6,pz=1e6
  return (x,z)=>{
    if(Math.hypot(x-px,z-pz)<9)return
    px=x;pz=z
    for(const cell of cells.values()){
      const dist=Math.hypot(x-cell.x,z-cell.z)
      const show=dist<386
      if(show&&!cell.group)generate(cell)
      if(cell.group){
        cell.group.visible=show
        if(dist>590){
          cell.group.children.forEach(m=>m.geometry.dispose())
          scene.remove(cell.group)
          cell.group=null
        }
      }
    }
  }
}
