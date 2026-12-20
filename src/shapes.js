/**
 * Utilidades de geometría: Batch (agrupa primitivas en una malla con color
 * por vértice), texturas de canvas y rótulos.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Usa Batch
 * para el decorado: una malla por bloque es mucho más rápida que miles.
 */
import * as T from 'three'

export const TAU = 2 * Math.PI
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const mix = (a,b,f) => a+(b-a)*f
export function random(seed=37) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
}

const cube = new T.BoxGeometry()
const shapes = new Map()
const color = new T.Color(), mat = new T.Matrix4(), e = new T.Euler(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3()
const normal = new T.Matrix3(), v = new T.Vector3()
const base = new T.MeshLambertMaterial({vertexColors:true, side:T.DoubleSide})
grain(base)

/**
 * Añade a un material un grano procedural en espacio del mundo: poros,
 * manchas y desgaste suaves, sin texturas. Evita el aspecto de plástico liso
 * del color por vértice. Amplitud total ~±7 %.
 * @param {T.Material} material
 * @returns {T.Material} el mismo material
 */
export function grain(material, amount = 1) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 grainPos;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ngrainPos = (modelMatrix * vec4(position, 1.)).xyz;')
    shader.fragmentShader = `varying vec3 grainPos;
float grainHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float grainNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(grainHash(i),grainHash(i+vec3(1,0,0)),f.x),mix(grainHash(i+vec3(0,1,0)),grainHash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(grainHash(i+vec3(0,0,1)),grainHash(i+vec3(1,0,1)),f.x),mix(grainHash(i+vec3(0,1,1)),grainHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float g = (grainNoise(grainPos*9.)-.5)*.07 + (grainNoise(grainPos*1.3)-.5)*.06 + (grainNoise(grainPos*.17)-.5)*.05;
      diffuseColor.rgb *= 1. + g*${amount.toFixed(2)};`)
  }
  material.customProgramCacheKey = () => 'grain' + amount
  return material
}

/** Agrupa decorado en una sola malla. La geometría de cada primitiva se reutiliza. */
export class Batch {
  constructor() {
    this.pos=[]; this.rgb=[]; this.norm=[]; this.indices=[]; this.uv=[]
  }
  add(g,c,x,y,z,w=1,h=1,d=1,ry=0,rx=0,rz=0) {
    const {position, normal:n} = g.attributes
    let j = this.pos.length/3
    if (ry instanceof T.Quaternion) q.copy(ry)
    else q.setFromEuler(e.set(rx,ry,rz,'YXZ'))
    mat.compose(p.set(x,y,z),q,s.set(w,h,d))
    normal.getNormalMatrix(mat)
    color.set(c)
    for (let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(mat)
      this.pos.push(v.x,v.y,v.z)
      v.fromBufferAttribute(n,i).applyNormalMatrix(normal)
      this.norm.push(v.x,v.y,v.z)
      this.rgb.push(color.r,color.g,color.b)
    }
    if (g.index) {
      for (let i=0;i<g.index.count;i++) this.indices.push(j+g.index.array[i])
    } else for(let i=0;i<position.count;i++) this.indices.push(j+i)
  }
  box(c,x,y,z,w,h,d,ry,rx,rz){this.add(cube,c,x,y,z,w,h,d,ry,rx,rz)}
  cyl(c,x,y,z,r,h,top=r,seg=8,ry,rx,rz){
    const key='c'+seg+':'+(top/r).toFixed(2)
    if(!shapes.has(key)) shapes.set(key,new T.CylinderGeometry(top/r,1,1,seg))
    this.add(shapes.get(key),c,x,y,z,r,h,r,ry,rx,rz)
  }
  oval(c,x,y,z,w,h,d,ry=0,rx=0,rz=0,detail=0) {
    if(!shapes.has(detail)) shapes.set(detail,new T.IcosahedronGeometry(1,detail))
    this.add(shapes.get(detail),c,x,y,z,w,h,d,ry,rx,rz)
  }
  pole(c,a,b,r,top=r,n=6) {
    const dir=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const len=dir.length()
    this.cyl(c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,len,top,n,
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()))
  }
  face(c,a,b,d,f,uv) {
    const j=this.pos.length/3
    const abx=b[0]-a[0],aby=b[1]-a[1],abz=b[2]-a[2],adx=d[0]-a[0],ady=d[1]-a[1],adz=d[2]-a[2]
    v.set(aby*adz-abz*ady,abz*adx-abx*adz,abx*ady-aby*adx).normalize()
    color.set(c)
    for(const pt of f?[a,b,d,f]:[a,b,d]){
      this.pos.push(...pt);this.norm.push(v.x,v.y,v.z);this.rgb.push(color.r,color.g,color.b)
    }
    this.indices.push(j,j+1,j+2)
    if(f)this.indices.push(j,j+2,j+3)
    if(uv)this.uv.push(...uv)
  }
  mesh(parent, material=base, cast=true, receive=true) {
    if (!this.pos.length)return
    const g=new T.BufferGeometry()
    for(const [name,arr,size] of [['position',this.pos,3],['normal',this.norm,3],['color',this.rgb,3],['uv',this.uv,2]]){
      if(arr.length)g.setAttribute(name,new T.Float32BufferAttribute(arr,size))
    }
    g.setIndex(this.indices)
    const m=new T.Mesh(g,material)
    m.castShadow=cast; m.receiveShadow=receive
    parent.add(m)
    return m
  }
}

export function paint(width,height,draw) {
  const cv=document.createElement('canvas')
  cv.width=width; cv.height=height
  draw(cv.getContext('2d'),width,height)
  const tex=new T.CanvasTexture(cv)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}

export function label(group,text,x,y,z,w,h,ang=0,fg='#fff4c9',bg='#16383b',font='800') {
  const tex=paint(1024,Math.round(1024*h/w),(ctx,W,H)=>{
    if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,W,H)}
    ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font=font+' '+Math.round(H*.86)+'px Barlow, sans-serif'
    ctx.fillText(text,W/2,H*.48,W*.94)
  })
  const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:!bg,alphaTest:.1}))
  panel.rotation.y=ang;panel.position.set(x,y,z); group.add(panel)
  return panel
}
