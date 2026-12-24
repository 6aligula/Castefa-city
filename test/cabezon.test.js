/**
 * El Cabezón (src/cabezon.js): F-CAB-01.
 */
import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createCabezon,GRAVITY,HEAD} from '../src/cabezon.js'
import {Solids} from '../src/geography.js'
import {WALKER} from '../src/physics.js'

const make=()=>{
  const cab=createCabezon(new T.Scene(),new Solids()),at=cab.person.position
  return {cab,at}
}

test('F-CAB-01 El Cabezón es negro, con una cabeza enorme, y lejos no te hace nada',()=>{
  const {cab,at}=make()
  assert.equal(cab.person.userData.neck.scale.x,HEAD)
  assert.ok(HEAD>=3,'muy cabezón')
  const player={x:at.x+GRAVITY.reach+30,z:at.z}
  for(let t=0;t<5;t+=1/30){const r=cab(1/30,t,{player,walking:true});assert.equal(r.pull,null);assert.equal(r.orbit,null)}
})

test('F-CAB-01 Cerca te arrastra: andando no te escapas, corriendo sí si no estás muy cerca',()=>{
  const {cab,at}=make()
  const pullAt=d=>{const r=cab(1/30,0,{player:{x:at.x+d,z:at.z},walking:true});return r.pull?Math.hypot(r.pull.vx,r.pull.vz):0}
  assert.ok(pullAt(5)>WALKER.walk,'a 5 m, andando no se escapa')
  assert.ok(pullAt(5)<WALKER.run,'pero corriendo sí')
  assert.ok(pullAt(10)<WALKER.walk,'a 10 m, andando todavía se escapa')
  assert.ok(pullAt(3)>pullAt(10),'más fuerte cuanto más cerca')
  const r=cab(1/30,0,{player:{x:at.x+6,z:at.z},walking:false})
  assert.equal(r.pull,null,'en un vehículo no le afecta')
})

test('F-CAB-01 Si te pilla, flotas en órbita alrededor de su cabeza y luego te escupe',()=>{
  const {cab,at}=make()
  const player={x:at.x+1,z:at.z}
  let r=cab(1/30,0,{player,walking:true}),t=0,orbits=0,release=null,minY=Infinity
  assert.equal(cab.state.mode,'orbita')
  while(t<GRAVITY.orbit+1&&!release){
    t+=1/30
    r=cab(1/30,t,{player,walking:true})
    if(r.orbit){
      orbits++;minY=Math.min(minY,r.orbit.y)
      const d=Math.hypot(r.orbit.x-at.x,r.orbit.z-at.z)
      assert.ok(Math.abs(d-GRAVITY.radius)<1e-6,'a su alrededor')
      Object.assign(player,{x:r.orbit.x,z:r.orbit.z})
    }
    release=r.release
  }
  assert.ok(minY>2,'levitando, por encima de la cabeza')
  assert.ok(orbits>GRAVITY.orbit*25,'un buen rato en órbita')
  assert.ok(release&&Math.hypot(release.vx,release.vz)>5&&release.vy>0,'te escupe lejos')
  assert.equal(cab.state.captures,1)
})
