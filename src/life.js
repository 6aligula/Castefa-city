/**
 * Vida ambiental: paseantes, jugadores de las otras pistas y tráfico.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 */
import * as T from 'three'
import {createPerson,createCar} from './actors.js'
import {random,TAU,mix} from './shapes.js'
import {walkZ,shore,duneZ,courts,dist,roadWidth,segmentDistance} from './geography.js'
import {carGap} from './physics.js'

/** Añade paseantes y tráfico. Devuelve la actualización por fotograma, con `people`: a quién alcanza el bate. */
export function populate(scene,geo,solids){
  const crowd=[],teams=[],traffic=[],rng=random(112)
  let seed=5
  const person=(x,z,a,swim=false)=>{
    const g=createPerson(seed++,{swim})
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
  // Bathers on a summer evening: lying or sitting on towels, and swimmers
  // whose heads and shoulders show above the water.
  const bathers=[],towels=new T.Group(),towelColors=[0xe8584a,0x2f8fc9,0xf4c542,0x49b39a,0xf28aa6,0xffffff]
  scene.add(towels)
  for(let i=0;i<30;i++){
    let x=(rng()-.5)*520
    if(x>-100&&x<30)x+=x<-35?-90:80      // keep the courts and El Péndulo clear
    const kind=i<12?'lie':i<22?'sit':'swim'
    const z=kind==='swim'?shore(x)+4+rng()*10:mix(duneZ(x)+3,shore(x)-4,rng())
    const g=person(x,z,rng()*TAU,true)
    if(kind==='lie'){g.rotation.set(-Math.PI/2,0,0,'YXZ');g.rotation.y=rng()*TAU;g.position.y=.15}
    if(kind!=='swim'){
      const towel=new T.Mesh(new T.PlaneGeometry(.95,1.9).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:towelColors[i%6]}))
      towel.position.set(x,.02,z);towel.rotation.y=g.rotation.y+(kind==='lie'?0:Math.PI/2)
      towel.receiveShadow=true;towels.add(towel)
    }
    bathers.push({g,x,z,kind,phase:rng()*TAU})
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
  let lastX=Infinity,lastZ=Infinity,lastTime=null
  /** Paciencia ante un atasco, s: el peatón se da la vuelta y el coche sigue. */
  const PATIENCE={walker:2,car:5}
  /**
   * @param {{car?:{x:number,z:number,yaw:number}, walker?:{x:number,z:number}|null}} [ego]
   *   el descapotable del jugador y el jugador a pie (null si va en coche):
   *   el tráfico y los peatones paran ante ellos
   */
  const update=(time,focus,active,ego={})=>{
    const dt=lastTime===null?0:Math.max(0,Math.min(.1,time-lastTime))
    lastTime=time
    const cars=traffic.filter(v=>v.link&&v.car.visible).map(({car:c})=>({x:c.position.x,z:c.position.z,yaw:c.rotation.y,c}))
    if(ego.car)cars.push(ego.car)
    /** Si hay un coche en (x,z), a menos de `gap` de su carrocería; `self`, el que pregunta. */
    const carAt=(x,z,gap,self)=>cars.some(c=>c.c!==self&&carGap(c.x,c.z,c.yaw,x,z)<gap)
    /** Si pasar de (x,z) a (X,Z) mete a un peatón en un coche (salir de uno siempre puede). */
    const into=(x,z,X,Z)=>cars.some(c=>{const d=carGap(c.x,c.z,c.yaw,X,Z);return d<.45&&d<carGap(c.x,c.z,c.yaw,x,z)})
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
    for(const {g,x,z,kind,phase} of bathers){
      g.visible=Math.abs(focus.x-x)<100&&Math.abs(focus.z-z)<90
      if(!g.visible)continue
      if(kind==='swim')g.position.set(x+Math.sin(time*.3+phase)*1.5,-.98+.06*Math.sin(time*1.7+phase),z)
      g.userData.animate(time+phase,0,kind==='sit'?'sit':kind==='swim'?'cheer':'idle')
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
      traffic.forEach((v,i)=>{
        if(v.link!==close[i])v.u=i*.249
        v.link=close[i];v.car.visible=!!v.link
      })
    }
    for(const v of residents){
      const {g,path,speed}=v
      if(!path)continue
      const {p,q,angle,phase,len}=path
      if(v.on!==path){v.on=path;v.t=(time*speed/len+2*phase)%2;v.wait=0}
      // Avanza si no tiene un coche delante; si se cansa de esperar, da media vuelta.
      const next=(v.t+dt*speed/len)%2,u=1-Math.abs(1-next),w0=1-Math.abs(1-v.t)
      const stop=dt>0&&!active&&into(mix(p[0],q[0],w0),mix(p[1],q[1],w0),mix(p[0],q[0],u),mix(p[1],q[1],u))
      if(!stop){v.t=next;v.wait=0}
      else if((v.wait+=dt)>PATIENCE.walker){v.t=2-v.t;v.wait=0}
      const t=v.t,w=1-Math.abs(1-t)
      g.position.set(mix(p[0],q[0],w),.04,mix(p[1],q[1],w))
      g.visible=!active&&dist(g.position,focus)<83
      if(!g.visible)continue
      g.rotation.y=angle+(t>1?Math.PI:0)
      g.userData.animate(time,stop?0:speed,stop?'idle':'walk')
    }
    const walkers=[...residents.filter(v=>v.path&&v.g.visible).map(v=>v.g.position),...(ego.walker?[ego.walker]:[])]
    traffic.forEach((v,i)=>{
      const {car,link:l}=v
      if(!l)return
      const speed=4+i%4,at=t=>[mix(l.x,l.X,t)-Math.cos(l.a)*1.21,mix(l.z,l.Z,t)+Math.sin(l.a)*1.21]
      // Frena si tiene delante otro coche (también el del jugador) o a alguien
      // andando. Ante otro coche que no se aparta, al rato sigue (atascos en cruces).
      const [x0,z0]=at(v.u),ax=x0+Math.sin(l.a)*2.4,az=z0+Math.cos(l.a)*2.4
      const person=walkers.some(w=>Math.hypot(w.x-ax,w.z-az)<1.3)
      const player=ego.car&&carGap(ego.car.x,ego.car.z,ego.car.yaw,ax,az)<.6
      const other=carAt(ax,az,.6,car)
      v.wait=other&&!player&&!person?(v.wait||0)+dt:0
      const ahead=!active&&(person||player||other&&v.wait<PATIENCE.car)
      v.v=ahead?0:Math.min(speed,(v.v??speed)+dt*3)
      v.u=(v.u+dt*v.v/l.len)%1
      const [x,z]=at(v.u)
      car.visible=!active&&!solids.blocked(x,z,.92)
      if(!car.visible)return
      car.position.set(x,.034,z);car.rotation.y=l.a
      car.userData.animate(time,v.v,0)
    })
  }
  /** Coches del tráfico a la vista: obstáculos para el descapotable. */
  update.cars=()=>traffic.filter(v=>v.link&&v.car.visible).map(v=>v.car)
  // Quienes están de pie o sentados; ni los que nadan ni los que duermen en la toalla.
  update.people=[...crowd,...residents,...bathers.filter(b=>b.kind==='sit')].map(v=>v.g).concat(teams.flatMap(t=>t.players))
  return update
}
