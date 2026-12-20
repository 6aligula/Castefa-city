/**
 * Cielo, luces, mar, arena, dunas y losas del paseo marítimo.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Los
 * shaders comparten la textura de ruido `grain`; mantén los colores en
 * espacio sRGB de la paleta y comprueba el resultado con capturas.
 */
import * as T from 'three'
import {Batch,random,mix,TAU} from './shapes.js'
import {walkZ,shore,duneZ} from './geography.js'
import {daylight} from './daylight.js'

function noiseMap(){
  const data = new Uint8Array(512*512), rnd=random(27)
  for(let i=0;i<data.length;i++) data[i]=rnd()*256
  const t=new T.DataTexture(data,512,512,T.RedFormat)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipMapLinearFilter
  t.generateMipmaps=true;t.needsUpdate=true
  return t
}
const noise = `
uniform sampler2D grain;
uniform float time;
uniform vec3 sunDir;
uniform float dusk;
float n(vec2 v){return texture2D(grain,v/512.).r;}
float fbm(vec2 v){
  return n(v)*.52+n(v*2.15)*.27+n(v*4.2)*.14+n(v*8.6)*.07;
}
`
function makeSky(scene,uniforms){
  const mat=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false, uniforms,
    vertexShader:`
    varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
    varying vec3 ray;
    ${noise}
    void main(){
      vec3 v=normalize(ray);
      float y=max(.001,v.y);
      float sun=clamp(dot(v,sunDir),0.,1.);
      vec3 blue=mix(vec3(.26,.72,.95), vec3(.035,.41,.81),smoothstep(.0,.6,y));
      blue=mix(blue,blue*vec3(.92,.9,1.)+vec3(.05,.02,.04),dusk);
      // The horizon warms towards the setting sun.
      vec3 horizon=mix(vec3(1.,.959,.86),mix(vec3(1.,.86,.72),vec3(1.,.7,.48),pow(sun,3.)),dusk);
      vec3 sky=mix(horizon,blue,1.-exp(-y*(10.-4.*dusk)));
      vec2 uv= v.xz/(y+.045)*vec2(1.7,2.25)+vec2(time*.013,16.);
      float cumulus=fbm(uv)+.13*fbm(uv*5.);
      float cloud=smoothstep(.633,.77,cumulus)*smoothstep(.015,.115,y);
      vec3 cloudTint=mix(vec3(1.),vec3(1.,.84,.74)+vec3(.1,.05,0.)*pow(sun,4.),dusk);
      sky=mix(sky,mix(vec3(.96,.977,1.),vec3(1.,1.,.98),smoothstep(.65,.77,cumulus))*cloudTint,cloud*.89);
      sky=mix(sky,mix(vec3(1.,.92,.75),vec3(1.,.74,.45),dusk),(.36+.25*dusk)*pow(sun,7.)+.6*pow(sun,120.));
      sky=mix(sky,vec3(1.,1.,.9), smoothstep(.9992,.9994,sun));
      gl_FragColor=vec4(sky,1.);
    }`
  })
  const sky=new T.Mesh(new T.SphereGeometry(1600,40,28),mat)
  sky.renderOrder=-3;scene.add(sky)
  return sky
}

/**
 * Relieve del horizonte en tres crestas. Perfil real visto desde la playa:
 * el macizo calizo del Garraf alto al oeste, las colinas de Castelldefels y
 * el Montmar al norte, y el llano del delta del Llobregat al este. El color
 * mezcla matorral verde oliva, roca caliza en lo alto y en las pendientes, y
 * bruma azul que crece con la distancia. Se ilumina con el sol del juego.
 */
function hills(scene){
  const rnd=random(970)
  const relief=new T.Group()
  scene.add(relief)
  const scrub=new T.Color('#6d8560'),pine=new T.Color('#4f6b4b'),rock=new T.Color('#b3ad9c'),haze=new T.Color('#a8bccb')
  const profile=a=>{
    // a: 0 = oeste, π/2 = norte, π = este.
    const garraf=Math.exp(-(((a-.25)/.55)**2))*1.15
    const hillsN=Math.exp(-(((a-1.45)/.45)**2))*.55
    const delta=1-Math.min(1,Math.max(0,(a-2.1)/.6))
    return Math.max(.05,garraf+hillsN)*(.35+.65*delta)
  }
  for(let j=0;j<3;j++){
    const b=new Batch(),rows=[],N=320,K=8
    const rad=950-j*125,mist=[.62,.4,.18][j]
    for(let i=0;i<=N;i++){
      const a=i/N*3.47-.34+j*.085
      const t=Math.max(0,Math.min(1,(a+.34-j*.085)*3.3))
      // Karst ridges: sharp crests from folded |sin| octaves.
      let ridge=0,amp=1,f=5.3
      for(let o=0;o<4;o++){ridge+=amp*(1-Math.abs(Math.sin(a*f+j*1.7+o)));amp*=.48;f*=2.13}
      const h=t*profile(a)*(.07+.05*ridge+rnd()*.006)*(1-j*.17)
      const row=[]
      for(let k=0;k<=K;k++){
        const d=rad*(1-k*.03+rnd()*.012)
        const fall=1-k/K
        row.push([-Math.cos(a)*d,d*(h*fall*fall*(3-2*fall)+rnd()*.004-.016),-Math.sin(a)*d])
      }
      rows.push(row)
      if(i)for(let k=0;k<K;k++){
        const prev=rows[i-1],top=1-k/K
        const slope=Math.abs(row[k][1]-row[k+1][1])/(rad*.03)
        const c=scrub.clone().lerp(pine,rnd()*.5).lerp(rock,Math.min(1,top*top*.7+slope*.5)*.5)
        c.lerp(haze,mist).multiplyScalar(.93+rnd()*.1)
        b.face(c,prev[k],row[k],row[k+1])
        b.face(c,prev[k],prev[k+1],row[k+1])
      }
    }
    b.mesh(relief,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,fog:false}),false,false)
  }
  return relief
}
function shoreStrip(b, back, front, color, y, uv=false){
  for(let i=-1440;i<1440;i+=4){
    const l=back(i),r=back(i+4),L=front(i),R=front(i+4)
    b.face(color,[i,y,l],[i,y,L],[i+4,y,R],[i+4,y,r],uv?[i,0,i,L-l,i+4,R-r,i+4,0]:null)
  }
}
function makeWater(scene,uniforms){
  const b=new Batch()
  shoreStrip(b,x=>shore(x)-2,()=>1450,0xffffff,.012,true)
  const m=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec2 loc;
      void main(){loc=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 loc;
      ${noise}
      void main(){
        float x=loc.x;
        float z=loc.y-1.6;
        float ripple=fbm(vec2(.6*x+time*.4,z*4.+time));
        float w=z-.32*sin(time*1.6+x*.38)-.16*sin(x*1.1+time*.8)-.25*ripple;
        if(w<0.) discard;
        // Mediterranean tones seen from the Castelldefels promenade: pale
        // green over the sandbar, then a muted blue rather than tropical cyan.
        vec3 col=mix(vec3(.45,.78,.72),vec3(.11,.58,.64),smoothstep(0.,8.,w));
        col=mix(col,vec3(.07,.38,.58),smoothstep(6.,48.,w));
        col=mix(col,vec3(.30,.55,.72),smoothstep(48.,260.,w));
        float phase=sin(z*1.95+time*1.9+ripple*4.+sin(x*.39+time));
        phase*=1.-smoothstep(.2,1.4,fwidth(z));
        col+=vec3(.042,.063,.078)*phase*ripple+vec3(.19,.26,.32)*(ripple-.55);
        float glint=smoothstep(.69,.84,ripple+.10*phase);
        float foam=(1.-smoothstep(.12,.77,w))*smoothstep(.27,.53,ripple+.31-w*.2);
        foam+=smoothstep(.88,1.,phase)*smoothstep(.4,.6,ripple)*(1.-smoothstep(1.,9.,z));
        col=mix(col,vec3(.97,1.,.98),clamp(foam+glint,0.,1.));
        col=mix(col,vec3(.975,.967,.896),smoothstep(185.,950.,z));
        // Evening light warms the water.
        col=mix(col,col*vec3(1.07,.92,.82)+vec3(.05,.02,0.),dusk*.7);
        gl_FragColor=vec4(col,1.);
      }
    `
  })
  b.mesh(scene,m,false,false)
}

function sandMaterial(color,uniforms){
  const sand=new T.MeshLambertMaterial({color})
  sand.onBeforeCompile=shader=>{
    shader.uniforms.grain=uniforms.grain
    shader.vertexShader='varying vec2 worldXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nworldXZ=position.xz;')
    shader.fragmentShader='varying vec2 worldXZ;\n'+noise+shader.fragmentShader.replace('#include <color_fragment>',`
      vec2 p=worldXZ;
      float wind=sin(p.x*11.+p.y*6.+4.*fbm(p*2.));
      float gr=n(p*120.)-.5;
      float grainy=gr*.35+(n(p*36.)-.5)*.138;
      float c=(fbm(p*.36)-.5)*.22 + wind*.031+grainy+(n(p*5.)-.5)*.044;
      diffuseColor.rgb*=1.+c;
    `)
  }
  return sand
}

// Passeig Marítim at Lluminetes: large grey concrete slabs, two across,
// laid in 2 m courses over darker joints (Street View, June 2026).
function promenade(b){
  const rnd=random(4711)
  shoreStrip(b,x=>walkZ(x)-2.5,x=>walkZ(x)+2.5,0x8e8b84,.027)
  const tones=[0xc3c0b8,0xbbb8b0,0xc9c6bd,0xb6b3ab,0xc0bdb4]
  for(let i=-1440;i<1440;i+=2){
    const l=walkZ(i),r=walkZ(i+2),g=.035
    for(const [a,c] of [[-2.45,-.02],[.02,2.45]]){
      b.face(tones[Math.floor(rnd()*tones.length)],[i+g,.031,l+a],[i+g,.031,l+c],[i+2-g,.031,r+c],[i+2-g,.031,r+a])
    }
  }
  // Low kerb towards the dunes.
  shoreStrip(b,x=>walkZ(x)+2.45,x=>walkZ(x)+2.62,0xd9d5cb,.075)
}

/**
 * Crea cielo, luces, mar, arena, dunas y paseo.
 * @returns {(time:number, camera:import('three').Camera)=>void} actualización por fotograma
 */
export function createCoast(scene, renderer){
  const uniforms={time:{value:0},grain:{value:noiseMap()},sunDir:{value:new T.Vector3(-.2,.66,.74)},dusk:{value:0}}
  scene.background=new T.Color('#bfe8fb')
  scene.fog=new T.FogExp2('#fffaec',.0053)
  const sky=makeSky(scene,uniforms), ridge=hills(scene)
  const hemi = new T.HemisphereLight('#e5f4ff','#ffdbb0',1.72)
  const sun = new T.DirectionalLight('#fff0d6',2.45)
  sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:1,far:170})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00022
  sun.shadow.normalBias=.018
  sun.shadow.radius=2
  const bounce=new T.DirectionalLight('#fff0d9',.63)
  bounce.position.set(25,6,9)
  scene.add(hemi,sun,sun.target,bounce)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const sand=sandMaterial('#ffdc9d',uniforms)
  const b=new Batch()
  shoreStrip(b,x=>walkZ(x)-4,x=>shore(x)+3,0xffffff,0)
  b.mesh(scene,sand,false,true)
  // Duller, grassier sand on the fenced dunes, with an irregular seaward edge.
  const dunes=new Batch()
  shoreStrip(dunes,x=>walkZ(x)+2.4,x=>duneZ(x)+.7*Math.sin(x*.61)+.9*Math.sin(x*.19),0xffffff,.006)
  dunes.mesh(scene,sandMaterial('#e2cd9b',uniforms),false,true)
  const land=new Batch()
  shoreStrip(land,()=>-1900,x=>walkZ(x)-3,0xd4cdad,-.05)
  promenade(land)
  shoreStrip(land,x=>shore(x)-2.7,x=>shore(x)+1,0xe2bc81,.006)
  land.mesh(scene,undefined,false,true)
  makeWater(scene,uniforms)
  const gulls=[],rng=random(219)
  for(let i=0;i<11;i++){
    const m=new Batch()
    for(const sign of [-1,1]){
      m.face(0xfffaf0,[0,0,-.17],[.4*sign,.14,0],[0,.04,.16])
      m.face(0xedece4,[.38*sign,.14,0],[.32*sign,.09,.065],[.87*sign,-.04,.18])
    }
    const gull=m.mesh(scene,undefined,false,false)
    gull.position.set(rng()*140-100,7+rng()*14,30+rng()*50)
    gulls.push(gull)
  }
  return (time,camera)=>{
    uniforms.time.value=time
    sky.position.copy(camera.position)
    ridge.position.set(camera.position.x*.94,0,camera.position.z*.94)
    const x=Math.round(camera.position.x/3)*3,z=Math.round(camera.position.z/3)*3
    // The sun sinks towards the west as the HUD clock runs (daylight.js).
    const light=daylight(time)
    uniforms.dusk.value=light.dusk
    uniforms.sunDir.value.set(...light.dir)
    sun.color.setRGB(...light.sun,T.SRGBColorSpace);sun.intensity=light.sunIntensity
    hemi.color.setRGB(...light.sky,T.SRGBColorSpace);hemi.groundColor.setRGB(...light.ground,T.SRGBColorSpace);hemi.intensity=light.skyIntensity
    scene.fog.color.setRGB(...light.fog,T.SRGBColorSpace)
    sun.position.set(x+light.dir[0]*80,light.dir[1]*80,z+light.dir[2]*80);sun.target.position.set(x,0,z)
    gulls.forEach((g,i)=>{
      const a=time*.13+i*TAU/11
      g.rotation.set(.05*Math.cos(time*2+i),-a-.5,.2*Math.sin(i+time))
      g.position.x=-25-24*Math.cos(a)-i*4
      g.position.y=8+i*.87+Math.sin(a*5)
      g.position.z=43+19*Math.sin(a)
    })
  }
}
