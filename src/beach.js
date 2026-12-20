import * as T from 'three'
import {Batch,random,mix,label,TAU} from './shapes.js'
import {walkZ,shore,courts} from './geography.js'

const ivory=0xfff6df,wood=0x9b5931,teak=0xc6884b,iron=0x35565c
const fabric=[0xf5544a,0x04afbc,0xffbb27,0xfb7b54,0x408ae1,0x09ae94]
const green=[0x367739,0x488b37,0x308053,0x96bd41,0x5ba344,0x26724b]
function palm(b,x,z,h,rnd,fine=true){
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

function umbrella(b,x,z,color,rnd,r=1.65,h=2.1,beach=true){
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

function deckChair(b,x,z,c){
  for(const s of [-1,1]){
    b.box(ivory,x+s*.33,.2,z,.05,.06,1.68)
    b.box(ivory,x+s*.33,.46,z-.72,.05,.06,.94,0,.72)
    for(const d of [-.6,.6])b.box(ivory,x+s*.33,.11,z+d,.05,.22,.06)
  }
  b.box(c,x,.23,z+.26,.62,.045,1.19)
  b.box(c,x,.48,z-.72,.62,.045,.94,0,.72)
}

function sail(b,x,z,size,col){
  b.cyl(0x526979,x,size*.51,z,.038,size)
  b.oval(ivory,x,.25,z,.44*size,.52,.9,0,0,0,1)
  b.box(0x186289,x,.48,z,.64*size,.19,1.65)
  const pt=(a,y)=>[x+a*size,.63+y*size,z]
  b.face(ivory,pt(.01,0),pt(.03,.93),pt(.35,0))
  b.face(col,pt(-.02,.08),pt(-.02,.8),pt(-.38,.08))
  b.face(col,[x+.04*size,.63+size*.24,z+.02],[x+.26*size,.63+size*.24,z+.02],[x+.23*size,.63+size*.32,z+.02],[x+.04*size,.63+size*.32,z+.02])
}

function tower(b,x,z){
  const red=0xf14f34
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

function pendulo(group,b,solids,rng){
  const cream=0xf9dfad, dark=0x453731
  // Glass, timber screens and adjoining sand-side terraces.
  b.box(cream,-4,2,-3,19,4,16)
  b.box(0xc39666,-4,4.15,-3,19.5,.4,16.3)
  b.box(0x34767c,-4,1.85,5.02,18.3,3.4,.15)
  b.box(0x49818a,5.51,1.87,-3,.05,3.43,15)
  for(let i=-13;i<6;i+=1.3)b.box(wood,i,2,5.14,.085,3.8,.12)
  for(let i=-10;i<6;i+=1.1)b.box(wood,5.6,2,i,.12,3.86,.09)
  b.box(teak,-4,.09,8.35,22,.22,6.5)
  b.box(cream,-5,3.97,8,21,.18,6.4)
  for(let i=-15;i<=6;i+=.3)b.box(wood,i,4.15,8.22,.13,.25,6.86)
  b.box(dark,-4.5,4.08,11.48,21.5,.68,.49)
  for(let i=-15;i<6;i+=3.5)b.box(wood,i,2,10.9,.18,4,.2)
  b.box(dark,-4,5.05,11,15,1.91,.54)
  for(let i=-11.3;i<3.6;i+=.16)b.box(0x724737,i,5.06,11.29,.073,1.87,.08)
  label(group,'P É N D U L O',-4,5.1,11.47,13.2,1.74,0,'#fff7da',null)
  label(group,'B E A C H   C L U B',-4,4.07,11.79,9.3,.64,0,'#fff4d6',null)
  label(group,'P É N D U L O',5.9,3.22,.4,7.8,1.05,Math.PI/2,'#fff7df','#594533')
  for(let i=0;i<5;i++){
    const x=-13.6+3.46*i,z=9.8
    b.cyl(dark,x,.61,z,.1,.86)
    b.cyl(cream,x,1.06,z,.81,.11,.81,12)
    for(const t of [-1,1]){
      b.box(teak,x+t*.97,.5,z,.6,.62,.72)
      b.box(ivory,x+t*.97,.82,z,.63,.1,.72)
      b.box(wood,x+t*1.27,1,z,.1,.68,.7)
    }
    b.cyl(0x70adb0,x,1.27,z,.115,.34,.075)
  }
  for(const x of [-14,-8,2,5]){
    b.cyl(0x996445,x,.46,11.65,.45,.87,.61,10)
    for(let j=0;j<13;j++)b.oval(green[j%6],x+rng()*.6-.3,1.3,11.65+rng()*.45,.18,.55+rng()*.51,.17,rng()*6,rng()*.8)
  }
  for(const [x,z] of [[-16,9],[7,10],[-18,4],[-28,9]])palm(b,x,z,6+rng()*3,rng)
  solids.box(-4,0,19,21,0,5)
  solids.box(-4,10,21,3,0,2.3)
}

function grass(b,x,z,rng,detail){
  for(let j=0;j<(detail?12:5);j++){
    const a=rng()*TAU,r=rng()*.38
    const X=x+Math.sin(a)*r,Z=z+Math.cos(a)*r,h=.16+rng()*.53
    b.face([0xb6b14b,0x9aaf43,0x8e9141,0xd6bb62,0x6a9850][j%5],[X,.02,Z],[X+.05,.02,Z+.065],[X+Math.sin(a)*.32,h,Z+Math.cos(a)*.29])
  }
}

export function buildBeach(scene, solids){
  const rng=random(115), chunks=[]
  for(let i=-11;i<11;i++){
    const x=i*100,near=Math.abs(x+50)<160
    const group=new T.Group(),b=new Batch()
    for(let j=x;j<x+100;j+=12.5){
      const zz=walkZ(j)
      if(Math.abs(j)>20){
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
      }
      if(Math.abs(j)>100||j>23){
        const dz=shore(j)-6-rng()*3
        umbrella(b,j,dz,fabric[Math.floor(rng()*6)],rng)
        if(rng()<.72) deckChair(b,j-2.4,dz,ivory)
      }
      if(j%50===0)sail(b,j,shore(j)+17+rng()*79,5+rng()*8,rng()<.5?ivory:fabric[Math.floor(rng()*6)])
    }
    for(let j=0;j<45;j++){
      const X=x+rng()*100,z=walkZ(X)+3.6+rng()*2.2
      if(X>10&&X<19||X<-12&&X>-90||Math.abs(X+3)<1.9)continue
      b.oval(rng()<.5?0x9eb448:0xaeb75e,X,.1,z,.32+rng()*.9,.17+rng()*.39,.63,rng()*3)
      grass(b,X,z,rng,near)
    }
    if(i!==0&&i!==-1){
      if(i%3===0)tower(b,x+20,shore(x+20)-11)
      for(let j=0;j<61;j++){
        const X=x+9, dz=walkZ(X)+2+j*(shore(X)-walkZ(X)-5)/61
        b.box(teak,X,.04,dz,2,.07,(shore(X)-walkZ(X)-5)/61-.023)
      }
    }
    b.mesh(group)
    chunks.push({x:x+50,group})
    scene.add(group)
  }
  const b=new Batch(),group=new T.Group()
  scene.add(group)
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
  for(const [x,z,h] of [[-9.5,18.86,8.25],[9,18.88,7.4],[-34,18.6,9],[24,18.2,9.6],[-54,18.6,7.3]]){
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
  return (x,z)=>{
    group.visible=Math.abs(x)<290&&z>-245
    for(const c of chunks)c.group.visible=Math.abs(x-c.x)<315&&z>-235
  }
}
