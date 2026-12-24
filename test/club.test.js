/**
 * Clientela de El Péndulo (src/club.js): F-MUN-22.
 */
import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createClub,elderLook} from '../src/club.js'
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

test('F-MUN-22 Se entra a pie en El Péndulo por la puerta de la fachada oeste',async()=>{
  // Lienzo de mentira: los rótulos se pintan en un canvas que en Node no existe.
  const ctx=new Proxy({},{get:()=>()=>{},set:()=>true})
  globalThis.document??={createElement:()=>({getContext:()=>ctx})}
  const {pendulo,DANCE_DOOR}=await import('../src/places/pendulo.js')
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
  // Las paredes siguen cerrando: ni por el cristal ni por la fachada oeste fuera de la puerta.
  assert.ok(!free(-5,5.08),'el cristal')
  assert.ok(!free(-13.5,2),'la pared oeste')
  assert.ok(!free(-9.75,2),'la barra')
})
