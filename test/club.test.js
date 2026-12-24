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
