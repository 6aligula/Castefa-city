/**
 * Vida del jugador (src/health.js): F-JUG-01.
 */
import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createHealth,ARM_EVERY,DEATH} from '../src/health.js'
import {createBlood} from '../src/blood.js'
import {createPerson} from '../src/actors.js'

test('F-JUG-01 La banda te hace sangrar; cada 5 golpes pierdes un brazo y a los 15 te mueres',()=>{
  const scene=new T.Scene(),player=createPerson(0),blood=createBlood(scene,player,{order:[1,-1]}),health=createHealth(blood)
  const arm=s=>player.userData.limbs.find(l=>l.s===s).arm.scale.x
  assert.equal(ARM_EVERY,5);assert.equal(DEATH,15)
  const said=[]
  for(let i=0;i<DEATH;i++)said.push(health.hit(0))
  assert.equal(said.filter(s=>s==='golpe').length,12)
  assert.equal(said[4],'brazo');assert.equal(said[9],'brazo');assert.equal(said[14],'muerto')
  assert.ok(arm(1)<.01&&arm(-1)<.01,'sin brazos')
  assert.equal(blood.state.level,DEATH,'sangra con cada golpe')
  assert.ok(player.userData.stumps.length===2,'con sus muñones')
  assert.equal(health.hit(0),null,'muerto ya no cuenta')
  health.revive()
  assert.deepEqual(health.state,{hits:0,arms:2,dead:false})
  assert.equal(arm(1),1);assert.equal(arm(-1),1);assert.equal(player.userData.stumps.length,0)
  // Segunda vida: vuelve a perder el derecho primero.
  for(let i=0;i<ARM_EVERY;i++)health.hit(0)
  assert.ok(arm(1)<.01&&arm(-1)===1)
})
