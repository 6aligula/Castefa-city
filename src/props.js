/**
 * Piezas de atrezo reutilizables para la playa y el paseo: palmeras,
 * sombrillas, hamacas, velas, torres de socorrista, cercas de cuerda de las
 * dunas, vegetación y redes de vóley decorativas.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Cada pieza
 * escribe en un Batch (shapes.js) en metros del mundo; no crea mallas propias
 * salvo que necesite un material distinto. Si una pieza imita algo real,
 * deja en el comentario la fuente y la fecha de la referencia.
 */
import * as T from 'three'
import {mix,paint,random,TAU} from './shapes.js'

export const ivory=0xfff6df,wood=0x9b5931,teak=0xc6884b,iron=0x35565c
export const fabric=[0xf5544a,0x04afbc,0xffbb27,0xfb7b54,0x408ae1,0x09ae94]
export const green=[0x367739,0x488b37,0x308053,0x96bd41,0x5ba344,0x26724b]
/** Palmera datilera curvada. `fine` añade hojas y segmentos para los bloques cercanos. */
export function palm(b,x,z,h,rnd,fine=true){
  const bend=(rnd()-.5)*h*.32,bendZ=(rnd()-.5)*h*.22
  const root=t=>[x+bend*t*t,h*t,z+bendZ*t*t]
  const n=fine?Math.ceil(h/.42):4
  for(let i=0;i<n;i++){
    const r=(.24-.08*i/n)*(i===0?1.26:1)
    b.pole([0x98603b,0x9e6643,0xa8754a,0x875639][Math.floor(rnd()*4)],root(i/n),root((i+1)/n),r,r*(fine?1.16:.97),7)
  }
  const [X,Y,Z]=root(1)
  b.oval(0x765122,X,Y-.1,Z,.48,.65,.49)
  for(let k=0;k<(fine?23:14);k++){
    const a=2.4*k+rnd()*.15,s=Math.sin(a),c=Math.cos(a)
    const span=(k<15?3+rnd()*1.35:1.55+rnd()*1.7)*Math.min(h/5,1.12)
    const reach=1.8+rnd()*.58
    const down=k<7?3.9:k<15?2.45:1.02
    const col = green[(k+Math.floor(rnd()*3))%green.length]
    const pt=(t,w=0,dy=0)=>[X+s*t*span+c*w,Y+reach*t-down*t*t+dy,Z+c*t*span-s*w]
    const seg=fine?12:5
    for(let i=0;i<seg;i++){
      const t=i/seg, u=(i+1)/seg
      const w=.41*Math.pow(Math.sin(Math.PI*(t+.04)),.65)
      for(const sign of [-1,1]){
        const tip=pt(u+.031,sign*w,-w*(.5+rnd()*.36))
        const foot=pt(t+.048,sign*w*(.83+rnd()*.21),-w*.51)
        b.face(col,pt(t),pt(u),tip,foot)
        if(fine&&i>1&&i<10)b.face(col,foot,pt(t+.06,sign*w*1.25,-w*1.12),tip)
      }
    }
  }
}

/** Sombrilla de gajos alternos; con `beach` añade toallas y nevera. */
export function umbrella(b,x,z,color,rnd,r=1.65,h=2.1,beach=true){
  b.cyl(wood,x,h*.5,z,.042,h)
  b.cyl(ivory,x,h+.35,z,.07,.28)
  const pt=(a,d,y)=>[x+Math.cos(a)*d*r,h+y,z+Math.sin(a)*d*r]
  const count=12
  for(let i=0;i<count;i++){
    const a=TAU*i/count,a2=a+TAU/count,m=(a+a2)/2
    const c=i%2?color:ivory
    b.face(c,pt(a,0,.47),pt(a,.48,.34),pt(a2,.48,.34))
    b.face(c,pt(a,.48,.34),pt(a,1,0),pt(a2,1,0),pt(a2,.48,.34))
    b.face(c,pt(a,1,0),pt(a,1,-.1),pt(m,.97,-.19),pt(a2,1,0))
    b.face(c,pt(a2,1,0),pt(a2,1,-.1),pt(m,.97,-.19))
  }
  if(!beach)return
  for(const off of [-.68,.7]){
    const a=(rnd()-.5)*.4
    b.box(off>0?color:ivory,x+off,.023,z+.37,.89,.035,1.96,a)
    for(const d of [-.82,.82])b.box(off<0?color:ivory,x+off+Math.sin(a)*d,.045,z+.37+d*Math.cos(a),.89,.01,.095,a)
  }
  b.box(0x40859e,x+.15,.18,z-.77,.48,.32,.32)
  b.box(ivory,x+.15,.35,z-.77,.51,.08,.35)
}

/** Hamaca de madera blanca con lona de color `c`. */
export function deckChair(b,x,z,c){
  for(const s of [-1,1]){
    b.box(ivory,x+s*.33,.2,z,.05,.06,1.68)
    b.box(ivory,x+s*.33,.46,z-.72,.05,.06,.94,0,.72)
    for(const d of [-.6,.6])b.box(ivory,x+s*.33,.11,z+d,.05,.22,.06)
  }
  b.box(c,x,.23,z+.26,.62,.045,1.19)
  b.box(c,x,.48,z-.72,.62,.045,.94,0,.72)
}

/** Velero ligero o windsurf fondeado en el agua, de mástil `size` m. */
export function sail(b,x,z,size,col){
  b.cyl(0x526979,x,size*.51,z,.038,size)
  b.oval(ivory,x,.25,z,.44*size,.52,.9,0,0,0,1)
  b.box(0x186289,x,.48,z,.64*size,.19,1.65)
  const pt=(a,y)=>[x+a*size,.63+y*size,z]
  b.face(ivory,pt(.01,0),pt(.03,.93),pt(.35,0))
  b.face(col,pt(-.02,.08),pt(-.02,.8),pt(-.38,.08))
  b.face(col,[x+.04*size,.63+size*.24,z+.02],[x+.26*size,.63+size*.24,z+.02],[x+.23*size,.63+size*.32,z+.02],[x+.04*size,.63+size*.32,z+.02])
}

// Lifeguard post: yellow cabin on white stilts, as along the Castelldefels beaches.
export function tower(b,x,z){
  const red=0xf6c41f
  for(const s of [-1,1])for(const t of [-1,1]){
    b.pole(ivory,[x+1.4*s,0,z+1.2*t],[x+1*s,2.4,z+.9*t],.095)
    b.box(ivory,x+s,3.54,z+t*.9,.09,2.3,.09)
  }
  b.box(teak,x,2.35,z,3.45,.19,2.9)
  b.box(red,x,2.94,z,2.14,1.1,1.97)
  b.box(ivory,x,3.53,z,2.36,.1,2.07)
  b.box(red,x,4.65,z,3.25,.25,2.85,0,.11)
  b.box(ivory,x+1.1,3,z,.06,.72,.24)
  b.box(ivory,x+1.1,3,z,.06,.24,.72)
  b.cyl(iron,x,4,z-.83,.045,6)
  b.face(0x32cc76,[x,6.99,z-.83],[x,6.25,z-.83],[x-1.6,6.4,z-1.36],[x-1.6,6.88,z-1.36])
  for(let i=0;i<9;i++)b.box(teak,x-1.25-i*.29,2.29-i*.27,z, .32,.07,.83)
}

/** Tonos de tronco pelado, poste envejecido y cuerda de cáñamo. */
export const log=[0xb9aa92,0xae9d84,0xc3b49b,0xa8967c], post=0x8b7458, rope=0xd9cba6

// Rope fence of weathered posts, as around the protected dunes.
export function ropeFence(b,a,c,fine,step=2.6){
  const len=Math.hypot(c[0]-a[0],c[1]-a[1]),n=Math.max(1,Math.round(len/step))
  const at=t=>[mix(a[0],c[0],t),mix(a[1],c[1],t)]
  for(let i=0;i<=n;i++){
    const [x,z]=at(i/n)
    b.cyl(post,x,.33,z,.055,.66,.05,fine?6:4)
    if(i===n)break
    const [X,Z]=at((i+1)/n),seg=fine?3:1
    for(let k=0;k<seg;k++){
      const p=t=>[mix(x,X,t),.55-.07*Math.sin(Math.PI*t),mix(z,Z,t)]
      b.pole(rope,p(k/seg),p((k+1)/seg),.016,.016,3)
    }
  }
}
/** Cerca de cuerda que sigue la curva z=f(x) entre x0 y x1, con huecos donde `skip(x)` es cierto. */
export function fenceAlong(b,f,x0,x1,fine,skip=()=>false){
  let start=null
  for(let x=x0;x<=x1;x+=2.5){
    const open=skip(x)||x+2.5>x1
    if(start===null&&!open)start=x
    if(start!==null&&open){
      if(x-start>1)ropeFence(b,[start,f(start)],[x,f(x)],fine)
      start=null
    }
  }
}

// Mediterranean dune scrub: dry grass with lilac flowers.
export function lavender(b,x,z,rng){
  for(let k=0;k<5;k++){
    const a=rng()*TAU,r=rng()*.32
    b.oval(rng()<.5?0xa98ccc:0xbca2d9,x+Math.sin(a)*r,.18+rng()*.14,z+Math.cos(a)*r,.07,.06,.07)
  }
  b.oval(0x8c9a63,x,.09,z,.36,.13,.32,rng()*3)
}

// Extra nets further along the shore: rough timber posts and red-taped nets.
export function spareCourt(b,nets,x,z,rng=random(x|0)){
  for(const s of [-1,1]){
    b.box(0x2f74c4,x+s*8,.025,z,.06,.012,8.04)
    b.box(0x2f74c4,x,.025,z+s*4,16,.012,.06)
    b.pole(post,[x,0,z+s*4.7],[x+(rng()-.5)*.05,2.62,z+s*4.7],.09,.08,7)
  }
  b.box(0xd5402c,x,2.39,z,.04,.07,8.2)
  b.box(0xd5402c,x,1.44,z,.035,.05,8.2)
  for(const s of [-1,1])b.box(0xd5402c,x,1.92,z+s*4.02,.04,.97,.05)
  nets.face(0xffffff,[x,1.44,z-4],[x,1.44,z+4],[x,2.37,z+4],[x,2.37,z-4],[0,0,8,0,8,1,0,1])
}
/** Textura de malla de red repetible para spareCourt. */
export function netTexture(){
  const t=paint(64,64,(c,W,H)=>{
    c.strokeStyle='rgba(30,36,40,.9)';c.lineWidth=3
    c.strokeRect(1.5,1.5,W-3,H-3)
  })
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(10,1)
  return t
}

/** Mata de hierba seca de duna. */
export function grass(b,x,z,rng,detail){
  for(let j=0;j<(detail?12:5);j++){
    const a=rng()*TAU,r=rng()*.38
    const X=x+Math.sin(a)*r,Z=z+Math.cos(a)*r,h=.16+rng()*.53
    b.face([0xb6b14b,0x9aaf43,0x8e9141,0xd6bb62,0x6a9850][j%5],[X,.02,Z],[X+.05,.02,Z+.065],[X+Math.sin(a)*.32,h,Z+Math.cos(a)*.29])
  }
}
