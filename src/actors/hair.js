/**
 * Cabello con hebras de longitud desigual y mechones curvos en el mismo
 * espacio que la cabeza. Usa su esqueleto y solo aparece en detalle cercano.
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 */
import * as THREE from 'three'
import { random, TAU } from '../shapes.js'
import { scalp, HEAD_SCALE, HEAD_PIVOT } from './head.js'

let texture=null,material
function hairTexture() {
  if(texture || typeof document==='undefined')return texture
  const c=document.createElement('canvas')
  c.width=512;c.height=512
  const ctx=c.getContext('2d'),rng=random(31)
  // Los bordes tienen menos densidad. Las hebras comparten ondulación pero
  // terminan a distintas alturas para abrirse en puntas en lugar de un fleco.
  for(let i=0;i<2400;i++){
    const f=rng(),x=(i%4+f)*128
    const len=512*(.59+rng()*.42)*(.7+.3*Math.sin(f*Math.PI))
    const bend=(rng()-.5)*17
    const l=115+Math.floor(rng()*140)
    ctx.strokeStyle='rgba('+l+','+l+','+l+','+(.32+rng()*.67)+')'
    ctx.lineWidth=.46+rng()*1.1
    ctx.beginPath()
    ctx.moveTo(x,0)
    ctx.bezierCurveTo(x+bend*.76,len*.4,x-bend,len*.7,x+bend,len)
    ctx.stroke()
  }
  texture=new THREE.CanvasTexture(c)
  texture.colorSpace=THREE.SRGBColorSpace
  texture.anisotropy=4
  return texture
}

/** Material mate con reflejo de fibra suave. Compartido por todos los peinados. */
export function hairMaterial(){
  if(!material){
    material=new THREE.MeshStandardMaterial({
      map:hairTexture(),vertexColors:true,alphaTest:.42,alphaToCoverage:true,
      side:THREE.DoubleSide,roughness:.78,metalness:0,envMapIntensity:.35
    })
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        reflectedLight.indirectSpecular*=.14;
        reflectedLight.directSpecular*=.3;
      `)
    }
    material.customProgramCacheKey=()=> 'mechones'
  }
  return material
}

/**
 * Tarjetas desde la coronilla hasta el contorno y recogido detrás de la nuca.
 * @param {number} id semilla
 * @param {number} hair tono del pelo
 * @param {boolean} longHair recogido
 * @param {number} joint índice del hueso de la cabeza
 */
export function hairCards(id,hair,longHair,joint){
  const rng=random(900+id),pos=[],nor=[],uv=[],col=[],idx=[]
  const base=new THREE.Color(hair),shade=new THREE.Color()
  const {sin,cos}=Math
  const style=longHair?3:id%3
  const cards=longHair?30:28
  const card=(segs,point)=>{
    const start=pos.length/3, u=Math.floor(rng()*4)/4
    const gain=(.98+rng()*.87)
    for(let i=0;i<=segs;i++){
      const t=i/segs
      for(const s of [-1,1]){
        const [p,n]=point(t,s)
        // Se aplica la escala antes de crear el Float32BufferAttribute.
        for(let k=0;k<3;k++)pos.push(HEAD_PIVOT[k]+(p[k]-HEAD_PIVOT[k])*HEAD_SCALE)
        nor.push(...n.normalize().toArray())
        uv.push(u+(s<0?0:.25),1-t)
        shade.copy(base).multiplyScalar(gain*(.78+.38*t))
        col.push(shade.r,shade.g,shade.b)
      }
      if(!i)continue
      const k=start+(i-1)*2
      idx.push(k,k+2,k+1,k+1,k+2,k+3)
    }
  }
  for(let layer=0;layer<2;layer++){
    for(let j=0;j<cards;j++){
      const a=TAU*(j+rng()*.65+layer*.5)/cards
      const front=Math.max(0,cos(a)),back=Math.max(0,-cos(a))
      const half=.19+rng()*.17
      const part=(style===2?.62:style===0?-.44:.19)*front
      const length=(style===0 ? .032 : style===1 ? .006 : style===2 ? .019 : .006)*Math.pow(front,1.75)
      const flick=(rng()-.38)*.01
      const curl=(style===1 ? .014 : .009)*rng()
      card(7,(t,s)=>{
        const local=t*(1-layer*.14)
        const az=a+s*half*(1-.46*t*t)+part*(t-.37)+flick*18*sin(t*4)
        const p=scalp(id,longHair,az,local)
        const lift=.0004+layer*.002+curl*sin(t*Math.PI)+flick*t*t
        p[0]+=sin(az)*lift+part*.03*t*t
        p[1]+=lift*(1-t)-t*t*(length+.007*back+flick)
        p[2]+=cos(az)*lift+.006*front*t*t
        const n=new THREE.Vector3(sin(az),1.42*(1-t)-back*.44*t,cos(az))
        return [p,n]
      })
    }
  }
  if(longHair)for(let i=0;i<20;i++){
    const a=TAU*i/20, length=.215+rng()*.055, flow=.1+rng()*.09
    card(6,(t,s)=>{
      const theta=a+s*.35
      const r=.024+.017*sin(t*Math.PI)+.004*sin(17*t+a)
      const x=-.009+.027*t-.009*sin(6*t)+sin(theta)*r
      const z=-.12-.033*sin(t*2.7)+cos(theta)*r-t*t*flow*.15
      return [[x,1.614-t*length,z],new THREE.Vector3(sin(theta),-.2,cos(theta))]
    })
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  geo.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3))
  const n=pos.length/3
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(new Uint16Array(n*4).map((_,i)=>i%4?0:joint),4))
  geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(new Float32Array(n*4).map((_,i)=>i%4?0:1),4))
  geo.setIndex(idx)
  return geo
}
