/**
 * Huellas de pisadas en la arena (InstancedMesh con un número fijo).
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 */
import * as T from 'three'
import { walkZ,shore } from './geography.js'

// A small, fixed-size ring of sole impressions. Fade and recycle the oldest steps.
/** Crea el sistema de huellas. Devuelve update(time, dt, actor, speed, onFoot). */
export function makeTracks(scene){
  const count=38
  const mesh=new T.InstancedMesh(
    new T.CircleGeometry(1,9).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0xb8834a,transparent:true,opacity:.235,depthWrite:false}),count)
  mesh.frustumCulled=false
  const mark=new T.Object3D(),prints=[]
  scene.add(mesh)
  let distance=0,sign=1
  return (time,dt,player,pace,onFoot)=>{
    const {x,z,y}=player.position
    if(onFoot&&pace>.25&&y<.08&&z>walkZ(x)+2.6&&z<shore(x)-2.5){
      distance+=pace*dt
      if(distance>.56+pace*.093){
        distance=0;sign*=-1
        const a=player.rotation.y
        prints.push({x:x-.23*Math.sin(a)+.11*sign*Math.cos(a),z:z-.23*Math.cos(a)-.11*sign*Math.sin(a),a:a+sign*.09,t:time})
      }
    }
    while(prints.length>count||prints.length&&time-prints[0].t>14)prints.shift()
    mesh.count=prints.length
    mesh.visible=mesh.count>0&&z>-100
    if(!mesh.visible)return
    prints.forEach(({x,z,a,t},i)=>{
      const s=Math.min(1,(14-time+t)/4)
      mark.scale.set(.066*s,1,.147*s)
      mark.position.set(x,.014,z);mark.rotation.y=a
      mark.updateMatrix();mesh.setMatrixAt(i,mark.matrix)
    })
    mesh.instanceMatrix.needsUpdate=true
  }
}
