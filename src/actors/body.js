/**
 * Anatomía del cuerpo y confección de las prendas del personaje.
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 * Coordenadas en reposo, +Z hacia delante. La piel y las prendas comparten
 * posiciones de articulación. Solo el detalle cercano lleva dedos y costuras.
 */
import { TAU, sin, cos, abs, min, max, ink, white, teal, navy } from './mesh.js'

const bell = x => Math.exp(-x*x)
const lerp = (a,b,t) => a+(b-a)*t
const clamp = t => max(0,min(1,t))

// El estampado sigue la sección de la prenda a cada altura. Así la tinta no
// atraviesa las paletillas ni queda suspendida sobre la espalda al moverse.
function dorsal(g,id,rings,sign) {
  const section = (row,x) => {
    const k = (sign===1?0:row.length/2)
    const at = i => row[(k+i+row.length)%row.length]
    for(let i=-row.length/4;i<row.length/4;i++){
      const a=at(i),b=at(i+1)
      if(x<=b[0]*sign)return lerp(a[2],b[2],clamp((sign*x-a[0])/(b[0]-a[0])))
    }
    return at(0)[2]
  }
  function inkPoint(x,y) {
    const i = rings.findIndex(row=>row[0][1]>=y)
    const a=rings[i-1],b=rings[i]
    const z=lerp(section(a,x),section(b,x),(y-a[0][1])/(b[0][1]-a[0][1]))
    return [sign*x,y,z+sign*.004]
  }
  function stripe(tint,lo,hi,l0,r0,l1=l0,r1=r0){
    const steps = max(1,Math.ceil((hi-lo)/.019))
    for(let j=0;j<steps;j++){
      const row=t=>{
        const l=lerp(l0,l1,t),r=lerp(r0,r1,t)
        return Array.from({length:5},(_,k)=>inkPoint(lerp(l,r,k/4),lerp(lo,hi,t)))
      }
      const a=row(j/steps),b=row((j+1)/steps)
      for(let k=0;k<4;k++)g.face(tint,a[k],a[k+1],b[k+1],b[k])
    }
  }
  if(id===0){
    stripe(white,1.165,1.33,-.046,-.002,.032,.075)
    stripe(white,1.33,1.372,-.075,.075)
    stripe(white,1.308,1.33,-.075,-.04,-.075,-.04)
    stripe(0xffc64a,1.397,1.412,-.037,.037)
    for(const s of [-1,1])stripe(0xdc4533,1.397,1.412,s*.015-.006,s*.015+.006)
  }else{
    stripe(white,1.165,1.37,-.022,.022)
    stripe(white,1.312,1.37,-.059,-.02,-.022,-.02)
  }
}

/**
 * Construye el tronco, trapecios y cuello. Los anillos incorporan la holgura
 * del algodón, los pliegues de la cintura y el ribete de la sisa.
 * @param {import('./mesh.js').Shapes} g malla de la persona o del conductor
 * @param {number} id variante de constitución y vestuario
 * @param {number} skin tono de piel
 * @param {boolean} slim constitución de hombros estrechos
 * @param {number} shirt color de camiseta
 * @param {number} shorts color del pantalón
 * @param {boolean} swim ropa de baño
 * @param {boolean} plain camiseta lisa, sin franjas
 */
export function torso(g,id,skin,slim,shirt,shorts,swim=false,plain=false) {
  const near=g.detail>1, n=near?32:12
  const tank=!swim&&id%5!==2
  const rib=id===0?0x066e75:shorts, contrast=shirt===white?navy:white
  const build=id<4?0:((id*17)%7-3)*.006
  const w=(slim?.127:.147)+build, h=slim?.173:.172, r=slim?.157:.182
  const bust=slim?.018:0
  // y, semiancho, fondo, sesgo anterior, amplitud del pliegue.
  const profile=[
    [.947,h,.132,-.005,.002],[.955,h+.005,.133,-.004,.003],
    [.972,h+.003,.133,-.004,.004],[.988,h-.003,.124,-.004,.004],
    [1.01,lerp(h,w,.5)+.004,.119,.001,.006],[1.025,lerp(h,w,.55),.113,.004,.004],
    [1.055,w+.004,.106,.007,.004],[1.098,w,.102,.008,.003],
    [1.145,w+.003,.105,.004,.003],[1.191,lerp(w,r,.36),.111,-.002,.003],
    [1.22,lerp(w,r,.53),.119+bust*.6,-.003+bust*.3,.002],
    [1.254,r*.931,.126+bust,-.003+bust*.52,.002],
    [1.298,r*.975,.132+bust*.8,-.005+bust*.38,.002],
    [1.33,r,.132+bust*.35,-.007,.002],[1.367,r,.124,-.012,.002],
    [1.401,r+.003,.116,-.014,.002],[1.423,r+.004,.103,-.012,.002],
    [1.441,r+.003,.087,-.011,.001],[1.452,r-.012,.079,-.009,.001],
    [1.465,r-.05,.075,-.006,.001],[1.485,.092,.068,-.002,.001],
    [1.492,.077,.063,.001,.001],[1.496,.066,.059,.002,0],
  ]
  const rows=near?profile:profile.filter((_,i)=>![1,3,4,5,7,9,11,14,16,18,21].includes(i))
  const rings=rows.map(([y,rx,rz,z0,wrinkle])=>Array.from({length:n},(_,j)=>{
    // Parametrizar la sisa con una hilera propia evita costuras en escalera.
    let a=TAU*j/n
    if(tank&&near){
      const k=min(j%16,16-j%16)
      const cut=1.36-.4*bell((y-1.33)/.077)
      const angle=k<=5?k*cut/5:k===6?cut+.072:lerp(cut+.072,Math.PI/2,(k-6)*.5)
      a=(j<8||j>=24?0:Math.PI)+(j<8||j>=24?1:-1)*(j>16?-angle:angle)
    }
    const X=sin(a),Z=cos(a)
    const cloth=!swim&&near
    const dart = sin(13*a+y*4+id)+.45*sin(19*a-y*14+.7)+.4*sin(7*a+y*32)
    const fold=cloth?wrinkle*dart*(.6+.7*abs(X)):0
    const pinch=bell((y-1.026)/.069)
    const x=(rx+fold)*X
    // En la espalda, relieve de las paletillas y surco de la columna.
    const u=abs(x)
    const chest=bell((y-(slim?1.271:1.324))/.074)*bell((u-.078)/.05)
    const scapula=bell((y-1.352)/.095)*bell((u-.096)/.048)
    const spine=bell(x/.027)*bell((y-1.286)/.175)
    const form=Z>0?chest*(slim?.019:.006):scapula*.008-spine*.005
    const z=z0+Z*(rz+fold+form)
    const v=y+(cloth?pinch*(sin(4*a+11*y)*.006+X*.009):0)
    // El escote es más bajo por delante. Mantener el estampado por debajo.
    const collar=clamp((y-1.422)/.07)*(Z>0?.051:.021)*Z*Z
    return [x,v-(swim?0:collar),z]
  }))
  g.join((i,j)=>{
    const y=(rows[i][0]+rows[i+1][0])*.5
    const edge=abs(sin((j+.5)*TAU/n))
    if(swim){
      if(!slim)return y<.972?shorts:skin
      const top=id%2===0?y>=1.22&&y<1.33:y<1.33
      return top||y<.972?shorts:skin
    }
    if(y<.955)return rib
    if(y>=1.485)return plain?shirt:contrast
    if(tank){
      const k=min(j%16,15-j%16)
      if(y>1.22&&y<1.453){
        if(near?k>5:edge>.87)return skin
        if(near&&k===5)return contrast
      }
      if(y<=1.22&&(near?k>=5:edge>.94))return rib
    }
    if(!plain&&id>3&&id%4===3&&(y>1.144&&y<1.19||y>1.298&&y<1.331))return white
    return id>3&&id%4===0&&y<1.145?shorts:shirt
  },rings)
  // Cuello de perfil inclinado, trapecios y hueco bajo la barbilla.
  g.loft(skin,[[1.428,.077,.059,0,-.004],[1.462,.069,.059,0,-.004],
    [1.502,.056,.054,0,-.003],[1.54,.052,.054,0,.001],[1.576,.054,.053,0,.003]],8)
  if(!swim&&(id===0||id===3)){
    for(const sign of [-1,1])dorsal(g,id,rings,sign)
  }
}

/** Redondea muslos, gemelos, tobillos y pantalón. El pie se anima desde el tobillo. */
export function legMesh(g,{slim,swim,skin,shorts,shirt,id},s,x,thigh){
  const calf=thigh+1,foot=thigh+2,near=g.detail>1
  const hem=slim?.719:id>3?.589+.022*(id%4):.644
  const scale=slim?.89:1
  g.joint=thigh
  const limb=[
    [.077,.031,.034,x,0,foot],[.127,.033,.039,x,0,calf],[.165,.031,.037,x,-.006,calf],
    [.239,.043,.051,x+.001*s,-.013,calf],[.318,.058,.068,x-.004*s,-.021,calf],
    [.357,.058,.071,x-.003*s,-.022,calf],[.399,.051,.06,x,-.013,calf],
    [.46,.045,.051,x,-.003,calf],[.491,.048,.056,x,.005,calf],
    [.515,.05,.058,x,.009],[.545,.053,.063,x,.006],
    [.596,.065,.076,x+.004*s,.003],[.682,.076,.094,x+.005*s,-.003],
    [.756,.081,.104,x+.003*s,-.006],[.816,.09,.112,x,-.009],[.905,.081,.108,x,-.009]
  ]
  const exposed=swim&&slim?limb:limb.filter(row=>row[0]<hem+.018)
  const rows=(near?exposed:exposed.filter((_,i)=>![1,3,5,7,10,12,14].includes(i))).map(([y,rx,rz,...rest])=>
    [y,rx*(y<.55?scale:1),rz*(y<.55?scale:1),...rest])
  if(!swim||!slim)rows.push([hem+.048,.071,.082,x,0])
  g.loft(skin,rows)
  if(!swim||!slim){
    const n=near?18:8,w=slim?.09:.096
    const shape=[
      [hem,w,.111],[hem+.011,w+.001,.113],[hem+.019,w+.002,.114],
      [hem+.026,w,.111],[hem+.041,w-.002,.113],[.787,.1,.123],
      [.824,.102,.126],[.865,.101,.121],[.918,.084,.112]
    ]
    const rings=shape.map(([y,rx,rz],i)=>Array.from({length:n},(_,j)=>{
      const a=TAU*j/n,b=sin(a)*s
      const k=near?.0037*(cos(8*a+8*y)+.6*sin(13*a-y*17)):0
      return [x+(rx+k)*sin(a),y+(i<5?.009*b+.006*cos(3*a):0),-.004+(rz+k)*cos(a)]
    }))
    g.join((i,j)=>{
      const side=s*sin((j+.5)*TAU/n)
      if(i===1)return white
      if(near&&side>.87&&i>1)return id===0?(side>.951?0x196068:0x25445e):shirt
      return shorts
    },rings)
  }
  g.joint=foot
  if(swim){
    g.loft(skin,[[.003,.033,.099,x,.038],[.015,.041,.117,x,.048],[.042,.042,.101,x,.031],
      [.075,.037,.064,x,.004],[.116,.034,.044,x]],8)
    if(near)for(let t=0;t<5;t++){
      const tx=x+s*(-.026+t*.014),len=.041-.003*t
      g.rod(skin,[tx,.014,.134],[tx,.012,.134+len],t?.007:.01,5,t?.006:.0085)
    }
    return
  }
  trainer(g,x,s,shirt,id)
}

// Secciones perpendiculares al eje de apoyo. La suela sube hacia la punta
// y el contrafuerte sigue el talón, con un cuello acolchado y cordones.
function trainer(g,x,s,tint,id){
  const near=g.detail>1,side=id===0?teal:tint
  const stations=[[-.083,.022,.097,.012],[-.074,.039,.127,.005],[-.041,.046,.138,0],
    [0,.045,.136,.003],[.05,.043,.108,.006],[.094,.051,.081,.002],
    [.13,.054,.064,0],[.165,.048,.057,.003],[.193,.034,.05,.012],[.204,.014,.039,.02]]
  const cross=stations.map(([z,w,h,b])=>{
    const v=b+.023,dx=-s*.008*clamp((z-.105)/.1)
    return [[-.81,b],[.81,b],[.98,b+.007],[1,v],[.93,v+.004],[.84,lerp(v,h,.67)],
      [.59,h],[-.59,h],[-.84,lerp(v,h,.67)],[-.93,v+.004],[-1,v],[-.98,b+.007]]
      .map(([u,y])=>[x+dx+w*u,y,z])
  })
  g.join((i,j)=>j===0||j===1||j===11?0x36404b:j===2||j===10?0xe2e1d8:
    j===3||j===9?side:i<2&&j>3&&j<9?navy:white,cross)
  g.loft(navy,[[.119,.043,.057,x,-.012],[.137,.042,.054,x,-.012],[.143,.039,.05,x,-.012]])
  if(near){
    for(let i=0;i<5;i++){
      const z=.037+i*.014,y=.128-i*.0092
      g.rod(0xbfc6c3,[x-.02,y,z],[x+.02,y-.003,z+.007],.0025,4)
      g.rod(white,[x+.02,y+.001,z],[x-.02,y-.002,z+.007],.002,4)
    }
    for(const d of [-1,1]){
      g.rod(side,[x+d*.041,.049,-.05],[x+d*.044,.076,.036],.005,4)
      g.rod(navy,[x+d*.044,.076,.036],[x+d*.048,.056,.09],.004,4)
    }
    g.box(side,x,.085,-.082,.021,.044,.008)
    for(let i=0;i<6;i++)g.box(0x263345,x,.003,-.051+.038*i,.06,.006,.02)
  }
  if(id===0){
    g.loft(i=>i===1?teal:white,[[.114,.042,.047,x],[.157,.041,.047,x],
      [.166,.041,.047,x],[.173,.041,.047,x]])
  }
}

/** Modela desde el deltoides hasta la palma, con el codo y muñeca flexibles. */
export function armMesh(g,{slim,swim,skin,shirt,id},s,x,arm) {
  const elbow=arm+1, near=g.detail>1, t=slim?.74:.89
  const rows=[
    [.899,.029,.035,0,-.002,elbow],[.932,.028,.032,.002,0,elbow],
    [.989,.035,.04,.004,.004,elbow],[1.044,.045,.05,.005,.006,elbow],
    [1.085,.049,.051,.004,.004,elbow],[1.114,.045,.045,.001,-.002,elbow],
    [1.141,.041,.044,0,-.006,elbow],[1.17,.044,.05,.002,-.004],
    [1.217,.051,.063,.003,-.002],[1.269,.054,.068,.001,.001],
    [1.304,.054,.065,-.002,.001],[1.343,.061,.068,-.002,-.003],
    [1.382,.066,.071,-.004,-.003],[1.411,.063,.069,-.011,-.004],
    [1.435,.054,.062,-.023,-.007],[1.451,.045,.054,-.038,-.01],
    [1.462,.029,.041,-.058,-.011],[1.468,.012,.018,-.064,-.012]
  ]
  const profile=rows.map(([y,w,d,dx,z,bone])=>[y,w*t,d*t,x+dx*s,z,bone])
  g.joint=arm
  const shortSleeves=!swim&&id%5===2
  const armRows=near?profile:profile.filter((_,i)=>![1,3,5,7,8,10,11,13,15,16].includes(i))
  g.loft(i=>shortSleeves&&armRows[i][0]>=1.26?shirt:skin,armRows)
  g.joint=elbow
  if(near)hand(g,skin,x,s,t)
  else g.loft(skin,[[.745,.022,.024,x-s*.019,.015],[.813,.023,.042,x,.009],[.909,.027,.031,x]],6)
  if(s===1&&id%3===0){
    g.loft(ink,[[.925,.032,.036,x,.001],[.945,.034,.037,x,.002]],8)
    g.loft(navy,[[.914,.011,.012,x+.032],[.92,.012,.02,x+.033],[.953,.012,.02,x+.033],[.959,.01,.012,x+.032]])
    if(near)g.box(ink,x+.045,.936,0,.004,.034,.032)
  }
}

// La palma gira levemente alrededor del cúbito. Cada dedo se recoge hacia
// el pulgar con dos articulaciones, longitudes y curvaturas diferentes.
function hand(g,skin,x,s,t){
  const point=(u,y,v)=>[x+s*(u-v*.24),y,v+u*.24]
  const profile=[[.800,.014,.037,.001,.009],[.815,.019,.042,.004,.007],
    [.854,.021,.043,.002,.006],[.884,.019,.036,0,.001],[.909,.027*t,.032*t,0,0]]
  g.join(skin,profile.map(([y,w,d,u,v])=>Array.from({length:12},(_,i)=>{
    const a=TAU*i/12
    return point(u+sin(a)*w*s,y,v+cos(a)*d)
  })))
  for(let i=0;i<4;i++){
    const z=-.022+i*.019, size=[.052,.07,.078,.073][i],r=[.0074,.0084,.009,.0083][i]
    const cur=.025-.004*i
    const a=point(.003,.815,z),b=point(.001,.798-size*.36,z+.002)
    const c=point(-cur*.55,.807-size*.76,z+.004),d=point(-cur,.81-size,z+.005)
    g.rod(skin,a,b,r,5,r*.95)
    g.rod(skin,b,c,r*.95,5,r*.88)
    g.rod(skin,c,d,r*.88,5,r*.74)
  }
  g.rod(skin,point(-.002,.87,.026),point(-.01,.837,.049),.013,5,.0105)
  g.rod(skin,point(-.01,.837,.049),point(-.018,.811,.054),.0105,5,.0085)
}

/**
 * Sombras locales en el color de los vértices. Como se calculan en reposo,
 * no nadan sobre la piel durante la animación ni precisan otra pasada.
 */
export function contour(g){
  for(let i=0;i<g.positions.length;i+=3){
    const j=i/3,b=g.joints[j*4]
    if(b===2)continue
    const x=abs(g.positions[i]),y=g.positions[i+1],z=g.positions[i+2]
    let occlusion=0
    if(b===1){
      occlusion=.24*bell((y-1.285)/.118)*bell((x-.178)/.049)
      occlusion+=.25*bell((y-1.53)/.062)*bell(x/.082)
      occlusion+=.07*bell((y-1.017+sin((x+z)*30)*.019)/.01)
      occlusion+=.06*bell((y-1.083+x*.16+z*.14)/.011)
    }
    else if(b===0||b===3||b===8){
      occlusion=.2*bell((y-.938)/.031)
      occlusion+=.32*bell((y-.821)/.143)*bell(x/.053)
      occlusion+=.12*bell((y-.848+abs(x-.076)*.53)/.012)
    }else if(b===6||b===11){
      occlusion=.31*bell((x-.158)/.041)*bell((y-1.301)/.126)
    }
    for(let k=0;k<3;k++)g.colors[i+k]*=1-occlusion
  }
}
