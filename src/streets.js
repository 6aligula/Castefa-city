/**
 * Calzada, acera, drenaje y mobiliario por tramo. Los ejes proceden del
 * extracto OSM del 12/12/2026. Para los colores de Ribera de Sant Pere,
 * Street View (1 Plaça del Mar, junio de 2026), ficha municipal 6518
 * y Catastro del proyecto. Las distancias entre elementos son aproximadas.
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 */
import {random,TAU} from './shapes.js'
import {walkZ,roadWidth,parkCar,spawn} from './geography.js'
import {tree,bins,parkedCars} from './cityprops.js'

/**
 * Cinta sobre un eje orientado. La distancia al borde de la calzada
 * permite sombrear la rodadura con independencia del rumbo de cada tramo.
 */
export function strip(b,a,d,w,c,h,off=0,tracks=false){
  const [x,z]=a,[X,Z]=d,dist=Math.hypot(X-x,Z-z)
  if(dist<.01)return
  const dx=(z-Z)/dist,dz=(X-x)/dist
  const pt=(A,B,u)=>[A+dx*(off+u),h,B+dz*(off+u)]
  b.face(c,pt(x,z,-w/2),pt(x,z,w/2),pt(X,Z,w/2),pt(X,Z,-w/2),
    tracks?[0,-w/2,0,w/2,dist,w/2,dist,-w/2]:null)
}
/**
 * Calle de OSM: calzada (Batch `tar`), aceras de panot (`pave`) y marcas
 * viales, farolas y árboles (`b`).
 */
export function road(b,r,solids,tar,pave){
  const {p,type}=r,w=roadWidth(type),rng=random(r.id)
  const rail=type==='rail',drive=w>=4.5,roadway=drive||type==='service'
  const color=rail?0xa29580:roadway?0x82817e:type==='cycleway'?0xb8775a:0xd9d2c4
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
    strip(surface,a,d,w,color,y,0,roadway)
    if(k<p.length-1||drive){
      for(let j=0;j<8;j++){
        const theta=j*TAU/8,edge=t=>[x+w*.5*Math.sin(t),y,z+w*.5*Math.cos(t)]
        surface.face(color,[x,y,z],edge(theta),edge(theta+TAU/8),null,roadway?[0,0,0,0,0,0]:null)
      }
    }
    if(!drive||len<6)continue
    const fx=dx/len,fz=dz/len
    const point=(v,t=0)=>[a[0]+fx*v-fz*t,a[1]+fz*v+fx*t]
    const ribera=r.id===22901576||r.id===22699489
    if(!['motorway','trunk','track'].includes(type))edges(b,point,w,len,fx,fz,ribera,r.id+k)
    if(w>5.5){
      for(let v=2.8;v+1.6<len;v+=5)strip(b,point(v),point(v+1.65),.115,0xf5eedd,.023)
      for(const side of [-1,1])strip(b,point(2),point(len-2),.083,0xf9ebcc,.022,(w*.5-.25)*side)
    }
    if(len>17&&k===1){
      for(let t=-w*.5+.7;t<w*.5-.3;t+=.78)strip(b,point(3.2,t),point(5.2,t),.37,0xf5f2e5,.026)
    }
    const binSide=w>=5.2&&len>30&&rng()<.7?bins(b,point,len,w,rng,solids,fx,fz):0
    // Cars parked in a line on the side without bins; not near the player's car or spawn.
    const parking=['tertiary','secondary','primary'].includes(type)||type==='residential'&&rng()<.55
    if(!ribera&&parking&&len>22)parkedCars(b,point,len,w,rng,solids,fx,fz,binSide?-binSide:(rng()<.5?-1:1),
      (x,z)=>Math.hypot(x-parkCar.x,z-parkCar.z)<14||Math.hypot(x-spawn.x,z-spawn.z)<14||z>walkZ(x)-6)
    for(let v=7;v<len-4;v+=12){
      const side=rng()<.5?-1:1
      const [tx,tz]=point(v,(w*.5+1)*side)
      if(ribera||tz>-19&&Math.abs(tx)<25||solids.blocked(tx,tz,.5)||Math.hypot(tx-268,tz+951)<23)continue
      if(rng()<.34){
        b.cyl(0x415159,tx,2.47,tz,.087,4.92,.055,6)
        b.box(0x42545a,tx,4.94,tz,.32,.13,1.3,Math.atan2(-fz,fx))
      }else tree(b,tx,tz,3.9+rng()*3.5,rng)
    }
  }
}

// Bordillo biselado, rigola de hormigón y junta oscura con el asfalto.
// El retranqueo en los extremos mantiene libres los cruces y vados.
function edges(b,point,w,len,fx,fz,ribera,seed){
  const gap=ribera?.48:Math.min(len*.28,3.2)
  const end=len-gap,rand=random(seed),angle=Math.atan2(-fz,fx)
  for(const s of [-1,1]){
    const edge=s*w*.5
    const at=(u,off,y)=>{
      const [x,z]=point(u,edge+s*off)
      return [x,y,z]
    }
    const band=(off1,y1,off2,y2,c)=>b.face(c,at(gap,off1,y1),at(end,off1,y1),at(end,off2,y2),at(gap,off2,y2))
    band(-.223,.019,-.16,.019,0x444749)
    band(-.16,.019,0,.026,0x9a968c)
    band(0,.026,.014,.078,0x827d72)
    band(.014,.078,.045,.099,0xcac6b9)
    band(.045,.099,.203,.099,0xb7b5ac)
    band(.203,.099,.229,-.017,0x96928a)
    if(len<10)continue
    for(let j=gap+.9;j<end-.3;j+=1.08){
      b.face(0x706f66,at(j,0,.08),at(j+.014,0,.08),at(j+.014,.21,.103),at(j,.21,.103))
    }
    if(len>=18){
      const offset=s*(w*.5-.212),v=gap+(end-gap)*(.29+.36*rand())
      const mark=(a,c,width,tone,y)=>strip(b,point(v+a),point(v+c),width,tone,y,offset)
      mark(-.29,.29,.34,0x605e58,.028)
      mark(-.25,.25,.3,0x212324,.03)
      for(let j=-.225;j<.25;j+=.061)mark(j,j+.023,.29,0x505150,.032)
    }
    if(ribera){
      const line=s*(w*.5-.276)
      strip(b,point(gap),point(end),.094,0xe2b338,.022,line)
      if(s===-1)for(let j=gap+.64;j<end;j+=2.55){
        const [x,z]=point(j,edge-.33)
        b.cyl(0x34493e,x,.051,z,.112,.12,.087,8)
        b.cyl(0x195445,x,.415,z,.061,.79,.05,8)
        b.cyl(0xe4e4d7,x,.692,z,.056,.072,.054,8)
        b.cyl(0x50736a,x,.811,z,.055,.039,.037,8)
      }
    }
  }
  if(len>17&&(ribera||rand()>.42)){
    const [x,z]=point(len*(ribera?.67:.41),w*.102)
    // Tapa de registro empotrada con dos anillos de fundición y relieve.
    for(const [r,y,c] of [[.422,.019,0x494848],[.374,.022,0x797773],[.355,.024,0x302f2e],[.327,.026,0x535151]]){
      const edge=t=>[x+Math.cos(t)*r,y,z+Math.sin(t)*r]
      for(let i=0;i<20;i++)b.face(c,[x,y,z],edge(TAU*i/20),edge(TAU*(i+1)/20))
    }
    for(let i=-5;i<=5;i++){
      const d=i*.055,span=Math.sqrt(.095-d*d)
      b.box(0x666360,x-fz*d,.028,z+fx*d,span*2,.004,.014,angle)
    }
  }
}
