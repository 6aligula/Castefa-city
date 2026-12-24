/**
 * El Péndulo (Carrer Ribera de Sant Pere 1, playa de Lluminetes).
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Referencias
 * usadas: Google Street View desde la playa (junio de 2026) y fotos de la
 * fachada en Google Maps (julio de 2026). Antes de cambiar la volumetría,
 * vuelve a mirarlas y consulta la parcela en el Catastro.
 */
import * as T from 'three'
import {Batch,mix,paint,random} from '../shapes.js'
import {log,palm} from '../props.js'

/** Sala de baile del interior: x −10,5…0,45, z −2…5 (donde bailan los de club.js). */
export const DANCE_HALL={x0:-10.3,x1:.2,z0:-1.6,z1:4.4,bar:-9.75}
/** Puerta de la sala, en la fachada oeste (la que da a la arena): centro y anchura, m. */
export const DANCE_DOOR={x:-13.5,z:-1.1,width:1.8}
/**
 * Puerta de la playa: en el ventanal, al final de un paso a ras de arena que
 * corta la tarima (en línea con el acceso entre dunas de X −3). Centro y anchura, m.
 */
export const BEACH_DOOR={x:-3,z:5.04,width:1.8}
const gapX0=BEACH_DOOR.x-BEACH_DOOR.width/2,gapX1=BEACH_DOOR.x+BEACH_DOOR.width/2
/** Si el tramo [a,b] de X toca el paso de la playa. */
const crossesGap=(a,b)=>b>gapX0-.05&&a<gapX1+.05

// Herringbone grey stone with the back-lit serif lettering of the street entrance.
function streetFace(){
  return paint(2048,496,(c,W,H)=>{
    c.fillStyle='#86837d';c.fillRect(0,0,W,H)
    const L=58,w=15,cw=L*Math.SQRT1_2,rnd=random(1)
    for(let col=0;col*cw<W+cw;col++){
      const up=col%2?1:-1
      for(let y=-L;y<H+L;y+=w*1.42){
        const v=170+Math.floor(rnd()*34)
        c.fillStyle=`rgb(${v-8},${v-10},${v-14})`
        c.save();c.translate(col*cw+cw/2,y);c.rotate(up*Math.PI/4)
        c.fillRect(-L/2+1,-w/2+1,L-2,w-2);c.restore()
      }
    }
    c.font='500 190px Georgia, "Times New Roman", serif'
    c.textBaseline='middle';c.letterSpacing='22px'
    c.shadowColor='rgba(255,214,150,.95)';c.shadowBlur=34
    c.fillStyle='#efe5d3'
    c.fillText('PĒNDULO',150,H*.47)
    c.shadowBlur=0
  })
}

function serif(group,text,x,y,z,w,h,ang,color){
  const tex=paint(1024,Math.round(1024*h/w),(c,W,H)=>{
    c.font='500 '+Math.round(H*.8)+'px Georgia, "Times New Roman", serif'
    c.textAlign='center';c.textBaseline='middle';c.letterSpacing=Math.round(H*.08)+'px'
    c.fillStyle=color;c.fillText(text,W/2,H*.52,W*.96)
  })
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:true,alphaTest:.1}))
  m.rotation.y=ang;m.position.set(x,y,z);group.add(m)
}

/*
 * Bar-restaurant by day, disco by night: inside, behind the glazing, a dance
 * floor of lit tiles, a mirror ball, a DJ booth and a bar along the west wall
 * with sacks of white bread flour and little heaps of it on the counter.
 */
function danceHall(group,b){
  const {x0,x1,z0,bar}=DANCE_HALL,glow=new Batch(),cx=(x0+x1)/2
  b.box(0x17141c,-5,4.32,1.5,11,.06,7)                          // ceiling
  b.box(0x241c2c,-5,2.2,-1.98,11,4.4,.04)                       // back wall
  b.box(0x241c2c,-10.48,2.2,2.4,.04,4.4,5.2)
  b.box(0x241c2c,-10.48,3.45,-1.1,.04,1.9,1.8)
  b.box(0x241c2c,.43,2.2,1.5,.04,4.4,7)
  entrance(group,b,glow)
  b.box(0x111014,-5,.01,1.5,11,.02,7)
  const tiles=[0xff2d6f,0x2de2ff,0xffd02d,0x8a3dff,0x37ff8b]
  for(let i=0;i<9;i++)for(let k=0;k<6;k++){
    glow.box(tiles[(i*3+k*2)%5],-8.2+i*.82,.025,-.6+k*.82,.78,.012,.78)
  }
  // Mirror ball and coloured spots.
  b.pole(0x222222,[cx,4.3,1.4],[cx,3.75,1.4],.01)
  b.oval(0xe8eef2,cx,3.55,1.4,.3,.3,.3,0,0,0,1)
  for(let i=0;i<8;i++){
    const x=x0+.8+i*1.3
    b.cyl(0x1c1c1c,x,4.18,-1.2,.12,.2)
    glow.cyl(tiles[i%5],x,4.07,-1.2,.09,.02)
  }
  // DJ booth at the back.
  b.box(0x1b1b1f,-2.1,.6,-1.35,2.4,1.2,.7)
  glow.box(0x2de2ff,-2.1,1.0,-.99,2.3,.06,.01)
  for(const x of [-2.7,-1.5])b.cyl(0x2a2a2a,x,1.22,-1.35,.2,.03,.2,14)
  // Bar along the west wall, with flour.
  b.box(0x4a3426,bar,.55,2.1,.7,1.1,4)
  b.box(0xd9c6a2,bar,1.13,2.1,.86,.06,4.2)
  glow.box(0xff9a3d,bar+.36,.1,2.1,.01,.05,4)
  for(let z=.35;z<=3.7;z+=1.1){
    b.oval(0xf6f4ee,bar+.18,1.18,z,.11,.04,.11,0,0,0,1)          // heap of white flour
    b.box(0xf3f1ea,bar+.05,1.165,z+.3,.03,.004,.22)             // a line of it
  }
  for(const [x,z] of [[-9.95,4.45],[-9.3,4.55],[-8.7,4.5]]){
    b.oval(0xf1ede2,x,.42,z,.28,.42,.2,0,0,0,1)                  // flour sacks
    serif(group,'HARINA',x,.52,z+.205,.42,.12,0,'#3a2a1a')
    serif(group,'pan blanco',x,.38,z+.205,.36,.07,0,'#7a1e1e')
  }
  glow.mesh(group,new T.MeshBasicMaterial({vertexColors:true}),false,false)
}

// Entrance on the west front: door frame, an open leaf, a step mat and a neon sign.
function entrance(group,b,glow){
  const {x,z,width:w}=DANCE_DOOR,frame=0x1d2022
  for(const s of [-1,1])b.box(frame,x-.04,1.3,z+s*(w/2+.06),.14,2.6,.12)
  b.box(frame,x-.04,2.64,z,.14,.12,w+.24)
  b.box(0x3a2a22,x-.08,1.25,z-w/2-.55,.05,2.5,.9)                   // door leaf, open against the wall
  b.box(0x2a2a2a,x-.6,.012,z,1,.02,w-.2)                             // mat
  glow.box(0xff2d6f,x-.06,3.05,z,.02,.08,1.7)
  serif(group,'DISCO',x-.08,3.3,z,1.6,.42,-Math.PI/2,'#ff5c9a')
}

/*
 * El Péndulo seen from the beach (Street View, June 2026): a raised timber
 * deck with a glass balustrade, a pergola of peeled logs under a scalloped
 * terracotta canopy with raffia lamps, a charcoal hall behind it with a
 * stone-arch wing to the west and a dark timber panel bearing the name to
 * the east, and a railed ramp leading east along the dunes. The street front
 * (north) is clad in grey herringbone stone. Local frame = world metres.
 */
export function pendulo(group,b,solids,rng){
  const charcoal=0x3b3c3f,coping=0x55575a,frame=0x1d2022,stone=0x8c7764,deck=0xa98058
  const canvas=[0xc9653b,0xbd5a34],raffia=0xc9a56c,rattan=0xd8c39a,table=0xdcc8a4
  const glass=new Batch(), H=.55
  // Hall, hollow behind the glazed dining room: the dance hall (club.js).
  b.box(charcoal,-4,2.3,-6.5,19,4.6,9)
  // West block with the entrance passage (DANCE_DOOR) from the sand.
  b.box(charcoal,-12,2.3,2.4,3,4.6,5.2)
  b.box(charcoal,-12,3.6,-1.1,3,2,1.8)
  b.box(0x2a2230,-12,2.58,-1.1,3,.04,1.8)                        // passage ceiling
  b.box(0x111014,-12,.01,-1.1,3,.02,1.8)
  b.box(charcoal,2.975,2.3,1.5,5.05,4.6,7)
  danceHall(group,b)
  b.box(coping,-4,4.66,-3,19.3,.16,16.3)
  for(const [x,z,w,d] of [[-8,-6,2.4,1.6],[-1,-8,1.6,1.2],[2.5,-4,2,1.4]])b.box(0xb9bcbe,x,5.05,z,w,.7,d)
  // West wing: rubble stone with an arched window.
  b.box(stone,-12,2.4,4.75,3,4.8,.7)
  for(let i=0;i<70;i++){
    const x=-13.4+rng()*2.8,y=.7+rng()*3.9,w=.25+rng()*.35
    b.box([0x9c8670,0x7d6956,0xa48f78][i%3],x,y,5.11,w,.16+rng()*.12,.03)
  }
  b.box(0xcab79c,-12,1.6,5.13,1.95,2.2,.04)
  b.cyl(0xcab79c,-12,2.7,5.13,1.02,.04,1.02,18,0,Math.PI/2)
  b.box(0x2b3d44,-12,1.6,5.17,1.6,2.1,.04)
  b.cyl(0x2b3d44,-12,2.7,5.17,.8,.04,.8,18,0,Math.PI/2)
  b.box(frame,-12,1.9,5.2,.05,2.9,.04)
  // Glazed dining room.
  // Glazing with the beach door (BEACH_DOOR) in it.
  for(const [a,c] of [[-10.45,gapX0],[gapX1,.45]]){
    glass.box(0xffffff,(a+c)/2,2.4,5.04,c-a,3.7,.03)
    b.box(frame,(a+c)/2,.3,5.04,c-a,.6,.08)
  }
  glass.box(0xffffff,BEACH_DOOR.x,3.42,5.04,BEACH_DOOR.width,1.65,.03)
  for(let x=-10.4;x<=.6;x+=1.37)if(!crossesGap(x-.1,x+.1))b.box(frame,x,2.4,5.1,.07,3.7,.07)
  for(const x of [gapX0-.05,gapX1+.05])b.box(frame,x,1.3,5.1,.1,2.6,.12)
  b.box(frame,BEACH_DOOR.x,2.62,5.1,BEACH_DOOR.width+.2,.1,.12)
  serif(group,'DISCO',BEACH_DOOR.x,3.05,5.17,1.5,.4,0,'#ff5c9a')
  b.box(frame,-5,4.22,5.1,11,.09,.09)
  // East timber panel with the name and a porthole.
  b.box(0x45302a,3.25,2.4,5.08,4.5,3.7,.2)
  for(let x=1.1;x<5.5;x+=.22)b.box(0x37251f,x,2.4,5.19,.03,3.7,.02)
  serif(group,'PĒNDULO',2.85,3.4,5.215,3.1,.72,0,'#fffaf0')
  b.cyl(0x8e8f8c,4.8,3.45,5.2,.38,.05,.38,16,0,Math.PI/2)
  b.cyl(0x1d2b31,4.8,3.45,5.23,.3,.04,.3,16,0,Math.PI/2)
  // Street front.
  const face=new T.Mesh(new T.PlaneGeometry(19,4.6),new T.MeshLambertMaterial({map:streetFace()}))
  face.rotation.y=Math.PI;face.position.set(-4,2.3,-11.02);group.add(face)
  for(const x of [-10.6,-9.2]){
    b.box(frame,x,1.3,-11.07,1.3,2.6,.08)
    b.box(0x2a3a40,x,1.3,-11.11,1.12,2.45,.02)
  }
  b.box(0xd6b37a,-9.9,2.75,-11.1,2.9,.05,.08)
  // Raised deck.
  // Raised deck, cut by the sand-level passage to the beach door.
  for(const [a,c] of [[-14.25,gapX0],[gapX1,5.75]]){
    b.box(0x7d5c3e,(a+c)/2,H/2,8.65,c-a,H,7.3)
    b.box(0x6c4f35,(a+c)/2,.18,12.33,c-a,.36,.06)
  }
  for(let x=-14.15;x<5.75;x+=.19)if(!crossesGap(x,x+.17))b.box(Math.floor(x*7)%3?deck:0xb48a60,x+.09,H+.012,8.65,.17,.025,7.28)
  for(let z=5.15;z<14.4;z+=.22)b.box(z*9%2<1?deck:0xb48a60,BEACH_DOOR.x,.03,z+.1,BEACH_DOOR.width-.1,.05,.19)
  // Glass balustrade with black posts; the east side opens onto the ramp.
  const pane=(a,c)=>{
    glass.face(0xffffff,[a[0],H+.05,a[1]],[c[0],H+.05,c[1]],[c[0],H+1.02,c[1]],[a[0],H+1.02,a[1]])
    b.box(frame,a[0],H+.52,a[1],.05,1.04,.05)
  }
  for(let x=-14.2;x<5.6;x+=1.65){
    const a=x,c=Math.min(x+1.65,5.7)
    if(!crossesGap(a,c))pane([a,12.2],[c,12.2])
    else{if(a<gapX0-.2)pane([a,12.2],[gapX0,12.2]);if(c>gapX1+.2)pane([gapX1,12.2],[c,12.2])}
  }
  for(const x of [gapX0,gapX1])for(let z=5.9;z<12.1;z+=1.6)pane([x,z],[x,Math.min(z+1.6,12.2)])  // along the passage
  for(let z=5.2;z<12.1;z+=1.75)pane([-14.2,z],[-14.2,Math.min(z+1.75,12.2)])
  for(const [z0,z1] of [[5.2,8.5],[10.8,12.2]])pane([5.7,z0],[5.7,z1])
  for(const [a,c] of [[-14.2,gapX0],[gapX1,5.7]])b.box(frame,(a+c)/2,H+1.04,12.2,c-a,.04,.06)
  // Log pergola.
  const xs=[-13.9,-9.8,-5.6,-1.4,2.6,5.45]
  for(const z of [5.7,12])for(const x of xs){
    const lean=(rng()-.5)*.08
    b.pole(log[Math.floor(rng()*4)],[x,H,z],[x+lean,4.32,z],.15,.125,8)
    b.box(0x3b3430,x+lean,4.38,z,.36,.1,.36)
  }
  for(const z of [5.7,8.85,12])b.pole(log[1],[-14.7,4.47,z],[6.25,4.47,z+(rng()-.5)*.1],.13,.12,8)
  const rafters=[]
  for(let x=-14.4;x<=6;x+=1.16){rafters.push(x);b.pole(log[Math.floor(rng()*4)],[x,4.62,5.1],[x+(rng()-.5)*.1,4.62,13.05],.075,.07,6)}
  // Scalloped terracotta canopy between the rafters.
  for(let k=1;k<rafters.length;k++){
    const x0=rafters[k-1],x1=rafters[k],c=canvas[k%2],pt=(t,z)=>[mix(x0,x1,t),4.7+.21*Math.sin(Math.PI*t),z]
    for(let i=0;i<6;i++)b.face(c,pt(i/6,5.25),pt(i/6,12.85),pt((i+1)/6,12.85),pt((i+1)/6,5.25))
    b.face(0xa94c2b,pt(0,12.85),pt(.5,12.85),pt(1,12.85))
  }
  // Raffia lamps and grass bundles hanging from the beams.
  for(const z of [7.25,10.45])for(let x=-13;x<5;x+=2.05){
    const X=x+(rng()-.5)*.3
    b.pole(0x2e2a27,[X,4.45,z],[X,3.9,z],.012,.012,3)
    b.cyl(raffia,X,3.62,z,.46,.56,.07,12)
    b.cyl(0xffe2a6,X,3.37,z,.2,.05,.2,8)
  }
  for(let x=-14;x<6;x+=.7)b.cyl(0xc4a46a,x+(rng()-.5)*.2,4.05,12.05+(rng()-.5)*.1,.13,.5,.03,5)
  // Bar counter and dining furniture.
  b.box(0x6e4e36,-10.4,H+.55,6.25,4.6,1.1,.7)
  b.box(0xd9c6a2,-10.4,H+1.13,6.25,4.8,.06,.86)
  for(let x=-12.4;x<=-8.4;x+=.5)b.cyl([0x3d6d5c,0xb57b3c,0xe0d8c0][Math.floor(rng()*3)],x,H+1.3,6,.04,.3)
  for(const z of [7.6,9.6,11.3])for(let x=-12.6;x<=4.4;x+=2.3){
    if(z<8&&x<-8||Math.abs(x-BEACH_DOOR.x)<1.9)continue
    b.box(table,x,H+.74,z,.8,.05,.8)
    b.cyl(0x5a4535,x,H+.37,z,.05,.72)
    for(const s of [-1,1]){
      const cx=x+s*.62
      b.box(rattan,cx,H+.46,z,.46,.05,.46)
      for(const d of [-.18,.18])for(const e of [-.18,.18])b.cyl(0x9b7b55,cx+d,H+.22,z+e,.02,.44)
      b.box(rattan,cx+s*.22,H+.75,z,.05,.55,.44)
      for(let k=-2;k<=2;k++)b.box(0xbfa77d,cx+s*.25,H+.75,z+k*.09,.02,.5,.025)
    }
  }
  // Railed ramp down to the dunes on the east side.
  for(let x=5.75;x<15.2;x+=.2){
    const y=mix(H,.06,(x-5.75)/9.45)
    b.box(x*5%2<1?deck:0xb48a60,x+.1,y,9.65,.18,.06,2.2)
  }
  for(const z of [8.5,10.8]){
    for(let x=5.9;x<15.4;x+=1.55)b.pole(log[2],[x,mix(H,.06,(x-5.75)/9.45)-.1,z],[x,mix(H,.06,(x-5.75)/9.45)+.95,z],.055,.05,6)
    b.pole(log[0],[5.8,H+.95,z],[15.3,1.01,z],.045,.045,6)
    b.pole(log[0],[5.8,H+.45,z],[15.3,.51,z],.035,.035,6)
  }
  glass.mesh(group,new T.MeshLambertMaterial({color:0xd5ecef,transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide}),false,false)
  for(const [x,z] of [[-17,9.5],[-18.5,4],[-28,9],[9,3.5]])palm(b,x,z,7+rng()*3,rng)
  // Hall, hollow: back, side blocks, glazing, the passage and the furniture inside.
  solids.box(-4,-6.6,19.4,9.2,0,5)
  solids.box(-12.075,2.5,3.25,5.4,0,5)
  solids.box(3.075,1.6,5.25,7.2,0,5)
  solids.box((-10.45+gapX0)/2,5.08,gapX0+10.45,.25,0,5)
  solids.box((gapX1+.45)/2,5.08,.45-gapX1,.25,0,5)
  solids.box(-9.75,2.1,.75,4,0,1.2,'bar')
  solids.box(-2.1,-1.35,2.4,.7,0,1.2,'bar')
  solids.box((-14.35+gapX0)/2,8.75,gapX0+14.35,7.3,0,1.2)
  solids.box((gapX1+5.85)/2,8.75,5.85-gapX1,7.3,0,1.2)
  solids.box(10.5,8.5,9.6,.15,0,1.1,'rail')
  solids.box(10.5,10.8,9.6,.15,0,1.1,'rail')
}
