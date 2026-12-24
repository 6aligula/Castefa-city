/**
 * Clientela de El Péndulo (src/club.js): F-MUN-22.
 */
import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createClub,elderLook,clubMusic} from '../src/club.js'
import {stepEvents,STEP,BPM} from '../src/reggaeton.js'
import {DANCE_HALL} from '../src/places/pendulo.js'

test('F-MUN-22 Dentro de El Péndulo bailan jubilados, casi todos calvos, y en la barra huelen harina',()=>{
  const scene=new T.Scene(),club=createClub(scene)
  assert.ok(club.people.length>=14)
  const looks=club.people.map((_,i)=>elderLook(i))
  assert.ok(looks.every(l=>l.old))
  assert.ok(looks.filter(l=>l.bald).length>looks.length/2,'la mayoría, calvos')
  const {x0,x1,z0,z1}=DANCE_HALL
  const start=club.people.map(g=>g.userData.limbs[1].arm.rotation.x)
  for(let t=0;t<3;t+=1/30)club(t,{x:0,z:20})
  club.people.forEach((g,i)=>{
    assert.ok(g.visible,'se ven desde la playa')
    assert.ok(g.position.x>x0-.1&&g.position.x<x1+.6&&g.position.z>z0-.1&&g.position.z<z1+.1,'dentro de la sala')
    const arm=g.userData.limbs[1].arm.rotation.x
    assert.ok(Number.isFinite(arm)&&arm!==start[i],'se mueven')
  })
  club(4,{x:500,z:-900})
  assert.ok(club.people.every(g=>!g.visible),'lejos no se dibujan')
})

test('F-MUN-22 Se entra a pie en El Péndulo desde la playa y por la fachada oeste',async()=>{
  // Lienzo de mentira: los rótulos se pintan en un canvas que en Node no existe.
  const ctx=new Proxy({},{get:()=>()=>{},set:()=>true})
  globalThis.document??={createElement:()=>({getContext:()=>ctx})}
  const {pendulo,DANCE_DOOR,BEACH_DOOR}=await import('../src/places/pendulo.js')
  const {Batch,random}=await import('../src/shapes.js')
  const {Solids}=await import('../src/geography.js')
  const solids=new Solids()
  pendulo(new T.Group(),new Batch(),solids,random(3))
  const free=(x,z)=>!solids.blocked(x,z,.28)
  // Desde la arena, al oeste, por el pasillo hasta la pista.
  const path=[[-17,DANCE_DOOR.z],[-9,DANCE_DOOR.z],[-5,1.5]]
  for(let i=1;i<path.length;i++){
    const [a,b]=[path[i-1],path[i]]
    for(let t=0;t<=1;t+=.02)assert.ok(free(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t),`bloqueado en ${a}→${b} (${t.toFixed(2)})`)
  }
  // Desde la orilla, recto por el paso de la tarima y la puerta del cristal.
  for(let z=25;z>=0;z-=.05)assert.ok(free(BEACH_DOOR.x,z),`puerta de la playa bloqueada en z=${z.toFixed(2)}`)
  assert.ok(!free(BEACH_DOOR.x-2,9),'la tarima sigue cerrada a los lados del paso')
  // Las paredes siguen cerrando: ni por el cristal ni por la fachada oeste fuera de la puerta.
  assert.ok(!free(-5,5.08),'el cristal')
  assert.ok(!free(-13.5,2),'la pared oeste')
  assert.ok(!free(-9.75,2),'la barra')
})

test('F-MUN-22 En la discoteca suena reguetón: dembow a 95 ppm, más fuerte y claro dentro',()=>{
  assert.equal(BPM,95)
  assert.ok(Math.abs(STEP*16-60/95*4)<1e-9,'un compás de 4 tiempos')
  const bar=[...Array(16)].map((_,i)=>stepEvents(i))
  assert.deepEqual(bar.flatMap((e,i)=>e.kick?[i]:[]),[0,4,8,12],'bombo a negras')
  assert.deepEqual(bar.flatMap((e,i)=>e.snare?[i]:[]),[3,6,11,14],'caja del dembow')
  assert.ok(bar[0].bass>50&&bar[0].bass<120,'bajo grave')
  const inside=clubMusic(-5,1),door=clubMusic(-3,7),far=clubMusic(-3,60)
  assert.deepEqual(inside,{level:1,open:1})
  assert.ok(door.level>.3&&door.level<1&&door.open<1,'desde la puerta, más bajo y tapado')
  assert.equal(far.level,0,'en la otra punta no se oye')
})

test('F-MUN-23 La banda de la discoteca ataca a quien entra, lo persigue fuera y luego vuelve a bailar',async()=>{
  const ctx=new Proxy({},{get:()=>()=>{},set:()=>true})
  globalThis.document??={createElement:()=>({getContext:()=>ctx})}
  const {pendulo}=await import('../src/places/pendulo.js')
  const {Batch,random}=await import('../src/shapes.js')
  const {Solids}=await import('../src/geography.js')
  const {GANG,CHASE,inHall}=await import('../src/club.js')
  const solids=new Solids()
  pendulo(new T.Group(),new Batch(),solids,random(3))
  const club=createClub(new T.Scene(),solids),gang=club.people.slice(0,GANG),homes=gang.map(g=>g.position.clone())
  const player={x:-3,z:20}
  let t=0,hits=0
  const run=(s,move=()=>{})=>{for(let k=0;k<s*30;k++){t+=1/30;move(1/30);hits+=club(t,player,{dt:1/30,player}).length}}
  run(3)
  assert.equal(hits,0,'fuera, nadie se mete contigo')
  assert.ok(gang.every((g,i)=>g.position.distanceTo(homes[i])<1e-6),'siguen bailando')
  // Entra por la puerta de la playa y se queda quieto en la pista.
  run(14,dt=>{if(player.z>1){player.z-=2*dt}})
  assert.ok(inHall(player)&&club.gang.angry)
  assert.ok(hits>0,'le pegan')
  assert.ok(gang.filter(g=>Math.hypot(g.position.x-player.x,g.position.z-player.z)<CHASE.punch+.3).length>=2,'lo rodean')
  // Sale corriendo a la arena: lo siguen fuera.
  run(8,dt=>{if(player.z<14)player.z+=3*dt})
  assert.ok(gang.filter(g=>!inHall(g.position)).length>=3,'salen detrás de él')
  // Se va lejos: vuelven a su sitio a bailar.
  player.z=80
  run(60)
  assert.equal(club.gang.angry,false)
  assert.ok(gang.every((g,i)=>g.position.distanceTo(homes[i])<1e-6),'cada uno en su sitio')
})
