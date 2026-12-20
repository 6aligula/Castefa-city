/**
 * Disposición de la playa de Lluminetes y su paseo marítimo: losas del paseo
 * (en coast.js), dunas con cercas, pasarelas, mobiliario, sombrillas, pistas
 * de vóley decorativas y El Péndulo.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Aquí solo se
 * decide dónde va cada cosa; las piezas están en props.js y los lugares
 * reales con nombre propio en src/places/. La escena se trocea en bloques de
 * 100 m que se ocultan lejos del jugador.
 */
import * as T from 'three'
import {bark} from './surfaces.js'
import {canopyCards,foliageMaterial} from './foliage.js'
import {Batch,random,mix,TAU} from './shapes.js'
import {walkZ,shore,duneZ,courts} from './geography.js'
import {ivory,wood,teak,iron,fabric,palm,umbrella,deckChair,sail,tower,ropeFence,fenceAlong,lavender,grass,spareCourt,netTexture} from './props.js'
import {pendulo} from './places/pendulo.js'

/**
 * Construye la playa y devuelve la función que muestra u oculta los bloques
 * según la posición del jugador.
 * @param {import('three').Scene} scene
 * @param {import('./geography.js').Solids} solids colisiones
 * @returns {(x:number,z:number)=>void}
 */
// Sand paths from the promenade to the volleyball courts, between nets.
const ACCESS=[-11,-33,-55,-77,-99]

export function buildBeach(scene, solids){
  const rng=random(115), chunks=[], trunks=bark('palm')
  for(let i=-11;i<11;i++){
    const x=i*100,near=Math.abs(x+50)<160
    const group=new T.Group(),b=new Batch()
    b.bark=new Batch()
    if(foliageMaterial())b.foliage=new Batch()
    for(let j=x;j<x+100;j+=12.5){
      const zz=walkZ(j)
      if(Math.abs(j)>40&&Math.round(j/12.5)%2===0){
        palm(b,j,zz-2.85,5.6+rng()*6.2,rng,near)
        solids.box(j,zz-2.85,.45,.45,0,6,'tree')
      }
      if(Math.abs(j)>42){
        b.cyl(iron,j-3,2.6,zz-1.88,.076,5.2,.045)
        b.box(iron,j-3,5.15,zz-1.53,.1,.094,.92)
        b.box(ivory,j-3,5.07,zz-1.35,.27,.12,.58)
        b.box(teak,j-1,.46,zz-1.76,2.01,.12,.56)
        b.box(teak,j-1,.77,zz-1.99,2.01,.56,.11)
        for(let k of [-.72,.72])b.box(iron,j-1+k,.22,zz-1.76,.11,.45,.44)
        if(Math.round(j/12.5)%3===0){
          b.cyl(0x2f6fb4,j+1.1,.42,zz-1.9,.27,.84,.29,10)
          b.cyl(0x245a94,j+1.1,.86,zz-1.9,.3,.06,.3,10)
        }
      }
      if((Math.abs(j)>100||j>23)&&!(j>-335&&j<-100)&&!(j>60&&j<134)){
        const dz=shore(j)-6-rng()*3
        umbrella(b,j,dz,fabric[Math.floor(rng()*6)],rng)
        if(rng()<.72) deckChair(b,j-2.4,dz,ivory)
      }
      if(j%50===0)sail(b,j,shore(j)+17+rng()*79,5+rng()*8,rng()<.5?ivory:fabric[Math.floor(rng()*6)])
    }
    // Protected dune reserve, continuous along the whole beach as on Street
    // View: sparse small grass tufts scattered over the sand, a few low shrubs
    // and lilac sea stock, roped off on both sides. Only the boardwalks and the
    // access paths between the volleyball courts (and El Péndulo's, at X −3) cut through it.
    const gap=X=>Math.abs(X-x-9)<1.6||X>11.5&&X<19.8||Math.abs(X+3)<1.8||ACCESS.some(a=>Math.abs(X-a)<1.3)
    const zIn=X=>mix(walkZ(X)+3.1,duneZ(X)-.4,rng())
    for(let j=0;j<(near?34:18);j++){
      const X=x+rng()*100,z=zIn(X)
      if(gap(X))continue
      if(rng()<.4)lavender(b,X,z,rng)
      else if(b.foliage){
        // Low mastic-like shrub: dark core plus photo leaf cards, sunk into the sand.
        const rx=.25+rng()*.55,ry=.16+rng()*.26
        b.oval(0x4f6330,X,.04,z,rx*.7,ry*.6,.4,rng()*3)
        canopyCards(b.foliage,rng()<.5?0xc9d6a8:0xb7c792,[X,ry*.55,z],[rx,ry,.5],'leaf',[X,-.2,z],rng)
      }else b.oval(rng()<.5?0x9eb448:0xaeb75e,X,.08,z,.25+rng()*.55,.14+rng()*.26,.5,rng()*3)
    }
    for(let j=0;j<(near?220:70);j++){
      const X=x+rng()*100
      if(!gap(X))grass(b,X,zIn(X),rng,near)
    }
    const hero=X=>X>-100&&X<24
    fenceAlong(b,X=>walkZ(X)+2.85,x,x+100,near,X=>gap(X)||!hero(X)&&Math.abs((X-x)%33-20)<1.3)
    fenceAlong(b,X=>duneZ(X)+.2,x,x+100,near,gap)
    if(i!==0&&i!==-1){
      if(i%3===0&&i!==-3)tower(b,x+20,shore(x+20)-11)
      // Plank boardwalk across the dunes, roped on both sides.
      const X=x+9,z0=walkZ(X)+2.6,z1=duneZ(X)+1.4
      for(let z=z0;z<z1;z+=.24)b.box(z*4%2<1?teak:0xb47e48,X,.05,z+.11,1.7,.07,.2)
      for(const s of [-1,1])ropeFence(b,[X+s*1,walkZ(X)+2.85],[X+s*1,duneZ(X)+.2],near,1.9)
    }
    b.mesh(group)
    b.bark.mesh(group,trunks)
    b.foliage?.mesh(group,foliageMaterial(),true,true)
    chunks.push({x:x+50,group})
    scene.add(group)
  }
  const b=new Batch(),group=new T.Group()
  scene.add(group)
  b.bark=new Batch()
  if(foliageMaterial())b.foliage=new Batch()
  pendulo(group,b,solids,rng)
  for(const court of courts)solids.box(court.x,court.z,.13,9.1,0,2.5,'net')
  for(const x of [-10.8,-33,-55,-77]){
    for(const z of [20.7,31.3]){
      b.cyl(iron,x,2,z,.027,4.1)
      const c=z>25?0xff6540:0xffc928
      const p=(u,v)=>[x-u*.83,1.37+v*2.7,z+u*.36+Math.sin(v*5.2)*.08]
      b.face(c,p(0,0),p(.84,.08),p(1,.9),p(0,1))
      b.face(c,p(1,.9),p(0,1),p(.75,.99))
      b.face(ivory,p(0,.41),p(.85,.51),p(.9,.58),p(0,.48))
    }
  }
  for(const [x,z,c] of [[-4,34,0xfc5140],[-13.5,37,0xffb028],[-31,35.6,0x18b5c3],[-37,37.4,0xfa6e48],[-57,35,0xffb638],[4.4,32.85,0x13afca],[17,33,0xea7751],[-25,12.9,0xdeb67d],[-30,12.9,0xdeb67d]]){
    umbrella(b,x,z,c,rng,1.65,2.03,z>18)
    solids.box(x,z,.12,.12,0,2.1,'pole')
  }
  for(const x of [-9,-9.9,-28.3,-29.3,9.6,10.62])deckChair(b,x,35,ivory)
  tower(b,-48,35)
  sail(b,-46,58,9,0xfc7253)
  sail(b,-97,72,12,ivory)
  sail(b,-23,86,7,0xfdb23b)
  for(let i=0;i<95;i++){
    const t=i/95
    b.box(i%4===0?0xd4a472:0xe1b47e,12.55+t*6,.043,15.85+t*22.2,2.55,.08,.219,.268)
  }
  const nets=new Batch()
  for(let k=0;k<8;k++)spareCourt(b,nets,-118-k*26,Math.max(courts[0].z,duneZ(-118-k*26)+5))
  for(let k=0;k<3;k++)spareCourt(b,nets,74+k*24,shore(74+k*24)-13)
  nets.mesh(group,new T.MeshBasicMaterial({map:netTexture(),transparent:true,alphaTest:.3,side:T.DoubleSide,depthWrite:false}),false,false)
  for(const [x,z,h] of [[24,18.2,9.6]]){
    palm(b,x,z,h,rng)
    solids.box(x,z,.5,.5,0,h,'tree')
  }
  for(let j=0;j<200;j++){
    const X=-10+rng()*21,z=18.66+rng()*2.68
    if(Math.abs(X+3)>1.65)grass(b,X,z,rng,true)
  }
  for(let i=0;i<17;i++){
    b.box(i%3===0?0xc68a54:0xdfa76d,-3,.05,18.55+i*.275,2.65,.093,.259)
  }
  for(const sign of [-1,1]){
    for(let j=0;j<6;j++)b.cyl(0xbc9465,-3+sign*1.44,.375,18.69+j*.82,.065,.75)
    for(let j=0;j<5;j++)for(let n=0;n<4;n++){
      const pt=t=>[-3+sign*1.44,.68-.09*Math.sin(t*Math.PI),18.69+(j+t)*.82]
      b.pole(0xefe2c2,pt(n/4),pt((n+1)/4),.021)
    }
  }
  // Small scattered shells and pebbles.
  for(let j=0;j<1700;j++){
    const x=-66+rng()*85,z=19+rng()*23,r=.011+rng()**4*.052
    b.face([0xd0985d,0xc9a477,0xffedc4,0xd7ac73][j%4],[x,.01,z],[x+r,.012,z+r*.39],[x+r*1.54,.01,z-r*.44])
  }
  for(let i=0;i<3;i++){
    const x=6.7+i*.36,z=21.5+i*.14
    b.oval([0xdd5736,0xf2ab27,0xe88962][i],x,.06,z,.13,.06,.105)
  }
  b.mesh(group)
  b.bark.mesh(group,trunks)
  b.foliage?.mesh(group,foliageMaterial(),true,true)
  return (x,z)=>{
    group.visible=Math.abs(x)<380&&z>-245
    for(const c of chunks)c.group.visible=Math.abs(x-c.x)<315&&z>-235
  }
}
