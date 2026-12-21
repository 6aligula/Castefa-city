/**
 * Tráfico y peatones (src/life.js): F-COC-06. Una calle de prueba con un coche
 * del jugador parado en medio.
 */
import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {populate} from '../src/life.js'
import {Solids} from '../src/geography.js'
import {carGap,carsTouch} from '../src/physics.js'

const road=(type,p)=>({type,p,x:(p[0][0]+p[1][0])/2,z:(p[0][1]+p[1][1])/2,w:Math.abs(p[1][0]-p[0][0]),d:Math.abs(p[1][1]-p[0][1])})
function run(roads,ego,focus,seconds,each){
  const life=populate(new T.Scene(),{roads},new Solids())
  for(let t=0;t<seconds;t+=1/30){life(t,focus,null,ego);each(life)}
}

test('F-COC-06 El tráfico para detrás del descapotable y no lo atraviesa',()=>{
  // El coche del tráfico baja la calle por el carril x=-1.21; el del jugador, parado en z=-150.
  const ego={car:{x:-1.21,z:-150,yaw:0}}
  let moved=false
  run([road('residential',[[0,-200],[0,-100]])],ego,{x:0,z:-150},30,life=>{
    const [c]=life.cars()
    if(!c)return
    if(c.position.z>-180)moved=true
    assert.ok(!carsTouch(ego.car,{x:c.position.x,z:c.position.z,yaw:c.rotation.y}),'se toca con el descapotable')
  })
  assert.ok(moved,'el tráfico circula hasta llegar a él')
})

test('F-COC-06 Los peatones paran ante un coche y no lo atraviesan',()=>{
  const ego={car:{x:0,z:-170,yaw:0}}
  let near=Infinity
  run([road('footway',[[-12,-170],[12,-170]])],ego,{x:0,z:-170},60,life=>{
    for(const g of life.people)if(g.visible&&Math.abs(g.position.z+170)<.01)near=Math.min(near,carGap(0,-170,0,g.position.x,g.position.z))
  })
  assert.ok(near<1,'el peatón llega hasta el coche')
  assert.ok(near>0,'pero no entra en él')
})
