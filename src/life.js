/**
 * Vida ambiental: paseantes, jugadores de las otras pistas y tráfico.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 */
import * as T from 'three'
import {createPerson,createCar} from './actors.js'
import {random,TAU,mix} from './shapes.js'
import {walkZ,shore,courts,dist,roadWidth,segmentDistance} from './geography.js'

/** Añade paseantes y tráfico. Devuelve la actualización por fotograma. */
export function populate(scene,geo,solids){
  const crowd=[],teams=[],traffic=[],rng=random(112)
  let seed=5
  const person=(x,z,a)=>{
    const g=createPerson(seed++)
    g.position.set(x,.04,z)
    g.rotation.y=a
    scene.add(g)
    return g
  }
  for(const [x,z,a] of [[-9.4,32.4,-1.7],[-10,33,3.8],[-15,20,-1.4],[-14.3,19.5,-1.2],[-8,14,1.3],[-1,13,-1],[1.8,13,2.4],[-17,37,0],[-38,32.8,-1.8],[5.3,34,.5],[260,-954,1.6],[261,-954,-1.8],[268,-947,1.6],[269,-947,-1.8],[275,-954,-2.5],[274,-955,1],[267,-959,2.62],[268,-960,-.66],[259,-944,2.1],[317,-1171,-2.8],[315,-1172,.6]]){
    crowd.push({g:person(x,z,a),x,z})
  }
  for(let i=0;i<34;i++){
    const x=(i%2?-1:1)*(rng()*130+3),z=i%3?walkZ(x)+rng()-.6:shore(x)-2.5
    crowd.push({g:person(x,z,0),x,z,walk:true,speed:1.04+rng()*.52,start:rng()*TAU,sea:i%3===0})
  }
  for(const {x,z} of courts.slice(1)){
    const players=[-1,1].flatMap(s=>[-1,1].map(t=>person(x+4.4*s,z+1.9*t,-s*Math.PI/2)))
    const ball=new T.Mesh(new T.SphereGeometry(.144,10,7),new T.MeshLambertMaterial({color:0xffcb35}))
    scene.add(ball)
    teams.push({players,ball,x,z})
  }
  const links=[],walks=[],residents=[]
  for(let i=0;i<16;i++)residents.push({g:person(0,0,0),speed:.9+rng()*.52})
  for(const r of geo.roads){
    if(!['residential','tertiary','pedestrian','living_street','footway'].includes(r.type))continue
    for(let i=1;i<r.p.length;i++){
      const [x,z]=r.p[i-1],[X,Z]=r.p[i],len=Math.hypot(X-x,Z-z)
      if(len<18||Math.max(z,Z)>-12)continue
      const inset=2/len
      const shift=(r.type==='footway'||r.type==='pedestrian'?0:roadWidth(r.type)/2+.51)*(rng()<.5?1:-1)
      const ox=(z-Z)*shift/len,oz=(X-x)*shift/len
      const p=[mix(x,X,inset)+ox,mix(z,Z,inset)+oz],q=[mix(X,x,inset)+ox,mix(Z,z,inset)+oz]
      let clear=true
      for(let j=0;j<=len;j+=1.35){
        if(solids.blocked(mix(p[0],q[0],j/len),mix(p[1],q[1],j/len),.25)){clear=false;break}
      }
      if(clear)walks.push({p,q,len:len-4,angle:Math.atan2(X-x,Z-z),phase:rng()})
    }
  }
  for(const r of geo.roads){
    if(!['tertiary','residential','living_street','trunk','motorway'].includes(r.type))continue
    for(let i=1;i<r.p.length;i++){
      const [x,z]=r.p[i-1],[X,Z]=r.p[i],len=Math.hypot(X-x,Z-z)
      if(len<32||Math.abs(x)<20&&z>-40)continue
      links.push({x,z,X,Z,len,a:Math.atan2(X-x,Z-z)})
    }
  }
  for(let i=0;i<12;i++){
    const car=createCar(i+1)
    car.userData.driver.visible=true
    scene.add(car)
    traffic.push({car})
  }
  let lastX=Infinity,lastZ=Infinity
  return (time,focus,active)=>{
    for(const {g,x,z,walk,speed,start,sea} of crowd){
      g.visible=Math.abs(focus.x-x)<112&&Math.abs(focus.z-z)<95
      if(!g.visible)continue
      if(walk){
        const t=time*speed/31+start
        const X=x+Math.sin(t)*31,Z=z+(sea?shore(X)-shore(x):walkZ(X)-walkZ(x))
        g.position.set(X,.045,Z)
        g.rotation.y=Math.sign(Math.cos(t))*Math.PI*.5
      }
      g.userData.animate(time+Math.abs(x),walk?speed:0,walk?'walk':'idle')
    }
    for(const {players,ball,x,z} of teams){
      const on=active?.x!==x&&dist(focus,{x,z})<102
      const phase=time*.69+x,stroke=Math.floor(phase),t=phase-stroke
      const X=s=>Math.cos(s*Math.PI)*4.3,Z=s=>Math.sign(Math.cos(s*Math.PI/2+.5))*1.8
      ball.visible=on
      ball.position.set(x+mix(X(stroke),X(stroke+1),t),2.02+2.6*t*(1-t)*4,z+mix(Z(stroke),Z(stroke+1),t))
      for(const player of players){
        player.visible=on
        if(!on)continue
        const hit=dist(player.position,ball.position)<1.17
        player.userData.animate(time,0,hit?'hit':'idle')
      }
    }
    if(Math.hypot(lastX-focus.x,lastZ-focus.z)>48){
      lastX=focus.x;lastZ=focus.z
      const paths=[]
      for(const path of walks){
        const d=segmentDistance(focus.x,focus.z,path.p,path.q)
        if(d<97)paths.push({d,path})
      }
      paths.sort((a,b)=>a.d-b.d)
      residents.forEach((v,i)=>{v.path=paths[i]?.path;v.g.visible=!!v.path})
      const close=links.filter(l=>dist(l,focus)<155).sort((a,b)=>dist(a,focus)-dist(b,focus))
      traffic.forEach((v,i)=>{v.link=close[i];v.car.visible=!!v.link})
    }
    for(const {g,path,speed} of residents){
      if(!path)continue
      const {p,q,angle,phase,len}=path
      const t=(time*speed/len+2*phase)%2,u=1-Math.abs(1-t)
      g.position.set(mix(p[0],q[0],u),.04,mix(p[1],q[1],u))
      g.visible=!active&&dist(g.position,focus)<83
      if(!g.visible)continue
      g.rotation.y=angle+(t>1?Math.PI:0)
      g.userData.animate(time,speed,'walk')
    }
    traffic.forEach(({car,link:l},i)=>{
      if(!l)return
      const t=(time*(4+i%4)/l.len+i*.249)%1
      const x=mix(l.x,l.X,t)-Math.cos(l.a)*1.21,z=mix(l.z,l.Z,t)+Math.sin(l.a)*1.21
      car.visible=!active&&Math.hypot(focus.x-x,focus.z-z)>3&&!solids.blocked(x,z,.92)
      if(!car.visible)return
      car.position.set(x,.034,z);car.rotation.y=l.a
      car.userData.animate(time,4+i%4,0)
    })
  }
}
