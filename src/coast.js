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
import {createSky} from './sky.js'
import {sand as sandSurface, surface, paving} from './surfaces.js'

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
    const mesh=b.mesh(relief,hillMaterial,false,false)
    smoothNormals(mesh.geometry)
  }
  return relief
}

// Aerial photo of rock and scrub (Poly Haven), in object space because the
// relief follows the camera. Two scales hide the tiling on 900 m of hillside.
const hillMaterial=surface(new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,side:T.DoubleSide,fog:false}),'hills',{
  set:'hillside',space:'object',scale:1/55,tint:.75,bump:1.2,ao:.5,flip:false,body:`
    float big=sFbm(sPos*.004);
    diffuseColor.rgb*=.82+.36*big;`})

/** Averages the normals of coincident vertices: smooth slopes instead of facets. */
function smoothNormals(geometry){
  const pos=geometry.attributes.position,nor=geometry.attributes.normal,sum=new Map()
  const key=i=>Math.round(pos.getX(i)*4)+','+Math.round(pos.getY(i)*4)+','+Math.round(pos.getZ(i)*4)
  for(let i=0;i<pos.count;i++){
    // Batch winds the two triangles of each quad oppositely: turn every normal
    // towards the viewer at the centre before averaging, or they cancel out.
    const k=key(i),n=sum.get(k)||[0,0,0]
    let x=nor.getX(i),y=nor.getY(i),z=nor.getZ(i)
    if(x*pos.getX(i)+y*pos.getY(i)+z*pos.getZ(i)>0){x=-x;y=-y;z=-z}
    n[0]+=x;n[1]+=y;n[2]+=z;sum.set(k,n)
  }
  for(let i=0;i<pos.count;i++){
    const [x,y,z]=sum.get(key(i)),l=Math.hypot(x,y,z)||1
    nor.setXYZ(i,x/l,y/l,z/l)
  }
  nor.needsUpdate=true
}
function shoreStrip(b, back, front, color, y, uv=false){
  for(let i=-1440;i<1440;i+=4){
    const l=back(i),r=back(i+4),L=front(i),R=front(i+4)
    b.face(color,[i,y,l],[i,y,L],[i+4,y,R],[i+4,y,r],uv?[i,0,i,L-l,i+4,R-r,i+4,0]:null)
  }
}
/**
 * Mar: color por profundidad, olas con normales procedurales, reflejo de
 * Fresnel del cielo fotográfico (sky.js), brillo del sol, transparencia en
 * la orilla y espuma donde rompe. uv.x = x del mundo, uv.y = metros desde
 * 2 m tierra adentro de la orilla.
 */
function makeWater(scene,uniforms,skyUniforms){
  const b=new Batch()
  shoreStrip(b,x=>shore(x)-2,()=>1450,0xffffff,.012,true)
  const m=new T.ShaderMaterial({
    uniforms:{...uniforms,skyDay:skyUniforms.day,skyDusk:skyUniforms.dusk,mixDusk:skyUniforms.mixDusk,
      shiftDay:skyUniforms.shiftDay,shiftDusk:skyUniforms.shiftDusk,haze:skyUniforms.haze},
    transparent:true,
    vertexShader:`
      varying vec2 loc;
      varying vec3 wpos;
      void main(){
        loc=uv;
        wpos=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.);
      }
    `,
    fragmentShader:`
      uniform sampler2D skyDay, skyDusk;
      uniform float mixDusk, shiftDay, shiftDusk, sunPower;
      uniform vec3 haze, sunColor;
      varying vec2 loc;
      varying vec3 wpos;
      ${noise}
      vec3 lin(vec3 c){return pow(c,vec3(2.2));}
      vec3 skyColor(vec3 v){
        v.y=max(v.y,.004);
        float u=atan(v.z,v.x)/${(2*Math.PI).toFixed(6)}+.5;
        float y=asin(clamp(v.y,0.,1.))/${(Math.PI/2).toFixed(6)};
        vec3 c=mix(textureLod(skyDay,vec2(u+shiftDay,y),4.).rgb,textureLod(skyDusk,vec2(u+shiftDusk,y),4.).rgb,mixDusk);
        return mix(c,haze,(1.-smoothstep(0.,.09,y))*.6);
      }
      // Height-field slope of a few directional swells plus fine chop.
      vec2 slope(vec2 p,float detail){
        vec2 s=vec2(0.);
        vec4 dirs[4];
        dirs[0]=vec4(normalize(vec2(.15,1.)),.55,.9);
        dirs[1]=vec4(normalize(vec2(-.35,1.)),.9,1.3);
        dirs[2]=vec4(normalize(vec2(.7,.6)),1.7,1.9);
        dirs[3]=vec4(normalize(vec2(-.8,.4)),3.1,2.6);
        for(int i=0;i<4;i++){
          float k=dirs[i].z, a=.032/k;
          float ph=dot(dirs[i].xy,p)*k+time*dirs[i].w;
          s+=dirs[i].xy*cos(ph)*a*k;
        }
        float e=.35;
        float h0=fbm(p*1.3+time*vec2(.15,.4));
        s+=detail*.14*vec2(fbm(p*1.3+vec2(e,0.)+time*vec2(.15,.4))-h0,fbm(p*1.3+vec2(0.,e)+time*vec2(.15,.4))-h0)/e;
        return s;
      }
      void main(){
        float x=loc.x;
        float z=loc.y-1.6;
        float ripple=fbm(vec2(.6*x+time*.4,z*4.+time));
        // Swash: the waterline runs up and down the beach.
        float w=z-.32*sin(time*1.6+x*.38)-.16*sin(x*1.1+time*.8)-.25*ripple;
        if(w<0.) discard;
        vec3 toEye=cameraPosition-wpos;
        float dist=length(toEye);
        vec3 V=toEye/dist;
        float detail=1.-smoothstep(25.,140.,dist);
        vec2 sl=slope(wpos.xz,detail)*mix(.25,1.,detail);
        vec3 N=normalize(vec3(-sl.x,1.,-sl.y));
        float NV=max(dot(N,V),0.);
        float F=.02+.98*pow(1.-NV,5.);
        vec3 R=reflect(-V,N);
        vec3 refl=lin(skyColor(R));
        // Water body: pale green over the sandbar, then Mediterranean blue.
        vec3 body=mix(lin(vec3(.36,.72,.66)),lin(vec3(.09,.48,.56)),smoothstep(0.,8.,w));
        body=mix(body,lin(vec3(.04,.25,.40)),smoothstep(6.,60.,w));
        body*=.55+.45*sunPower;
        vec3 col=mix(body,refl,F);
        // Sun glitter: sharp highlight on the wave facets.
        float spec=pow(max(dot(R,sunDir),0.),mix(180.,700.,detail));
        col+=lin(sunColor)*spec*(4.5*sunPower);
        // Breaking foam near the shore and on crests close to it.
        float phase=sin(z*1.95+time*1.9+ripple*4.+sin(x*.39+time));
        float foam=(1.-smoothstep(.12,.77,w))*smoothstep(.27,.53,ripple+.31-w*.2);
        foam+=smoothstep(.88,1.,phase)*smoothstep(.4,.6,ripple)*(1.-smoothstep(1.,9.,z));
        foam=clamp(foam,0.,1.);
        col=mix(col,lin(vec3(.95,.97,.96))*(.65+.35*sunPower),foam);
        // Distance haze towards the horizon.
        col=mix(col,lin(haze),smoothstep(260.,1300.,dist)*.85);
        // Shallow water is see-through over the wet sand.
        float alpha=mix(smoothstep(0.,2.6,w)*.78+.22,1.,foam);
        alpha=max(alpha,F);
        gl_FragColor=vec4(col,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  m.depthWrite=false
  const mesh=b.mesh(scene,m,false,false)
  mesh.renderOrder=1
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
export function createCoast(scene, renderer, skies){
  const uniforms={time:{value:0},grain:{value:noiseMap()},sunDir:{value:new T.Vector3(-.2,.66,.74)},dusk:{value:0},sunColor:{value:new T.Color()},sunPower:{value:1}}
  scene.background=new T.Color('#bfe8fb')
  scene.fog=new T.FogExp2('#fffaec',.0036)
  const sky=createSky(scene,renderer,skies), ridge=hills(scene)
  // Most ambient light now comes from the photographic sky (scene.environment);
  // the hemisphere light only lifts the Lambert materials that remain.
  const hemi = new T.HemisphereLight('#e5f4ff','#ffdbb0',.5)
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
  const sand=sandSurface('#f3d7a4')
  const b=new Batch()
  shoreStrip(b,x=>walkZ(x)-4,x=>shore(x)+3,0xffffff,0)
  b.mesh(scene,sand,false,true)
  // Duller, grassier sand on the fenced dunes, with an irregular seaward edge.
  const dunes=new Batch()
  shoreStrip(dunes,x=>walkZ(x)+2.4,x=>duneZ(x)+.7*Math.sin(x*.61)+.9*Math.sin(x*.19),0xffffff,.006)
  dunes.mesh(scene,sandSurface('#d9c497'),false,true)
  const land=new Batch(),base=new Batch()
  shoreStrip(base,()=>-1900,x=>walkZ(x)-3,0xbfb9aa,-.05)
  base.mesh(scene,paving(),false,true)
  promenade(land)
  shoreStrip(land,x=>shore(x)-2.7,x=>shore(x)+1,0xe2bc81,.006)
  land.mesh(scene,undefined,false,true)
  makeWater(scene,uniforms,sky.uniforms)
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
    ridge.position.set(camera.position.x*.94,0,camera.position.z*.94)
    const x=Math.round(camera.position.x/3)*3,z=Math.round(camera.position.z/3)*3
    // The sun sinks towards the west as the HUD clock runs (daylight.js).
    const light=daylight(time)
    sky.update(camera,light)
    uniforms.dusk.value=light.dusk
    uniforms.sunDir.value.set(...light.dir)
    uniforms.sunColor.value.setRGB(...light.sun)
    uniforms.sunPower.value=light.sunIntensity/2.45
    sun.color.setRGB(...light.sun,T.SRGBColorSpace);sun.intensity=light.sunIntensity
    hemi.color.setRGB(...light.sky,T.SRGBColorSpace);hemi.groundColor.setRGB(...light.ground,T.SRGBColorSpace);hemi.intensity=light.skyIntensity*.3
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
