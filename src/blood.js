/**
 * Sangre de dibujos animados para Darío: gotas al recibir el golpe, manchas en
 * la arena y en su ropa y su cara. Crece con cada batazo hasta un tope.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Todo sale de
 * conjuntos de tamaño fijo: no se crean mallas por golpe. Con `BLOOD` a false
 * el juego queda igual, pero sin sangre.
 */
import * as T from 'three'
import {GRAVITY} from './physics.js'
import {random,TAU} from './shapes.js'

/** Interruptor general. */
export const BLOOD=true
/** Golpes hasta el máximo de manchas en el cuerpo. */
export const SOAKED=10
const RED=0xb01217, DROPS=70, STAINS=40

/** Parche curvo transparente sobre el cuerpo, con su lienzo. */
function patch(rx,rz,y,height,arc,z=0){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const geo=new T.PlaneGeometry(1,1,20,6),p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)*arc
    p.setXYZ(i,Math.sin(u)*rx,y+p.getY(i)*height,Math.cos(u)*rz+z)
  }
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4}))
  mesh.visible=false
  return {mesh,map,g:canvas.getContext('2d')}
}

/**
 * @param {T.Scene} scene
 * @param {T.Group} person quien sangra
 * @returns {{hit:(yaw:number)=>void, puddle:(x:number,z:number)=>void, update:(dt:number)=>void, state:{level:number,stains:number}}}
 */
export function createBlood(scene,person){
  const state={level:0,stains:0},rng=random(77)
  if(!BLOOD)return {hit(){},puddle(){},update(){},state}
  const m=new T.Matrix4(),q=new T.Quaternion(),v=new T.Vector3(),s=new T.Vector3(),up=new T.Vector3(0,1,0)
  const pool=(geo,n,material)=>{
    const mesh=new T.InstancedMesh(geo,material,n)
    m.makeScale(0,0,0)
    for(let i=0;i<n;i++)mesh.setMatrixAt(i,m)
    mesh.frustumCulled=false
    mesh.visible=false
    scene.add(mesh)
    return mesh
  }
  const drops=pool(new T.SphereGeometry(1,7,5),DROPS,new T.MeshLambertMaterial({color:RED}))
  const blot=new T.CircleGeometry(1,22).rotateX(-Math.PI/2),b=blot.attributes.position
  for(let i=1;i<b.count;i++){const k=.78+.22*Math.sin(i*2.4)*Math.cos(i*1.1);b.setX(i,b.getX(i)*k);b.setZ(i,b.getZ(i)*k)}
  b.setXYZ(b.count-1,b.getX(1),0,b.getZ(1))
  const stains=pool(blot,STAINS,new T.MeshLambertMaterial({color:0x8d1014,transparent:true,opacity:.82,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
  const flying=Array.from({length:DROPS},()=>({on:false,p:new T.Vector3(),v:new T.Vector3(),r:0}))
  let next=0,nextStain=0
  // Cara (hueso del cuello), pecho y espalda (hueso del torso).
  const marks=typeof document==='undefined'?[]:[
    {...patch(.088,.112,.045,.15,2,.004),on:'neck'},
    {...patch(.196,.151,.25,.46,2.3,-.004),on:'back'}
  ]
  for(const k of marks)person.userData[k.on].add(k.mesh)

  function stain(x,z,r){
    m.compose(v.set(x,.021+.0004*(nextStain%STAINS),z),q.setFromAxisAngle(up,rng()*TAU),s.set(r,1,r*(.7+rng()*.3)))
    stains.setMatrixAt(nextStain++%STAINS,m)
    stains.instanceMatrix.needsUpdate=true
    stains.visible=true
    state.stains=Math.min(STAINS,nextStain)
  }
  /** Salpicadura con un reguero que cae. */
  function splat(g,x,y,r){
    g.fillStyle=g.strokeStyle=rng()<.6?'#b01217':'#8d1014'
    g.beginPath();g.arc(x,y,r,0,TAU);g.fill()
    for(let i=0;i<6;i++){
      const a=rng()*TAU,d=r*(1+rng()*.9)
      g.beginPath();g.arc(x+Math.cos(a)*d,y+Math.sin(a)*d,r*(.12+rng()*.25),0,TAU);g.fill()
    }
    g.lineCap='round';g.lineWidth=r*.42
    g.beginPath();g.moveTo(x,y);g.lineTo(x+(rng()-.5)*r*.5,y+r*(1.6+rng()*2.2));g.stroke()
  }
  return {
    state,
    /** Un golpe más. @param {number} yaw hacia dónde salen las gotas */
    hit(yaw){
      state.level++
      const lying=person.rotation.x<-1
      for(let i=0;i<12+Math.min(state.level,SOAKED)*2;i++){
        const d=flying[next++%DROPS],a=yaw+(rng()-.5)*2.2,f=.8+rng()*2.6
        d.on=true;d.r=.012+rng()*.022
        d.p.copy(person.position);d.p.y+=lying?.25:1.5
        if(lying){d.p.x-=Math.sin(person.rotation.y)*1.5;d.p.z-=Math.cos(person.rotation.y)*1.5}
        d.v.set(Math.sin(a)*f,1+rng()*2.6,Math.cos(a)*f)
      }
      drops.visible=true
      if(state.level>SOAKED)return
      for(const {g,map,mesh,on} of marks){
        for(let i=0;i<(on==='neck'?1:2);i++)splat(g,40+rng()*176,on==='neck'?10+rng()*90:20+rng()*140,(on==='neck'?11:12)+rng()*(6+state.level))
        map.needsUpdate=true
        mesh.visible=true
      }
    },
    /** Charco donde queda tumbado. */
    puddle(x,z){stain(x,z,.16+Math.min(state.level,SOAKED)*.035)},
    update(dt){
      if(!drops.visible)return
      let any=false
      flying.forEach((d,i)=>{
        if(!d.on)return
        d.v.y-=GRAVITY*dt
        d.p.addScaledVector(d.v,dt)
        if(d.p.y<.03){
          d.on=false
          if(i%3===0)stain(d.p.x,d.p.z,d.r*2.4)
        }else any=true
        m.compose(d.p,q.identity(),s.setScalar(d.on?d.r:0))
        drops.setMatrixAt(i,m)
      })
      drops.instanceMatrix.needsUpdate=true
      drops.visible=any
    }
  }
}
