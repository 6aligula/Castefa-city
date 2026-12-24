import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createLoader,bucketPose,tractorBody,onSand} from '../src/tractor.js'
import {createBat} from '../src/bat.js'
import {createPerson,createTractor} from '../src/actors.js'
import {createCarState,stepCar,TRACTOR,CAR} from '../src/physics.js'
import {Solids,parkTractor,walkZ,shore} from '../src/geography.js'

/** Tractor en la arena mirando a +X, con dos personas: una delante y otra detrás. */
function beach(){
  const tractor=createTractor(),player=createPerson(0),heard=[]
  tractor.position.set(parkTractor.x,.03,parkTractor.z);tractor.rotation.y=Math.PI/2
  const people=[createPerson(5),createPerson(6)]
  people[0].position.set(parkTractor.x+6,.04,parkTractor.z+.3)
  people[1].position.set(parkTractor.x-8,.04,parkTractor.z)
  const sound=s=>heard.push(s)
  const bat=createBat(player,{people,solids:new Solids(),sound})
  const loader=createLoader(tractor,{people,sound,knock:bat.knock,isDown:bat.isDown})
  const s=createCarState(tractor.position,Math.PI/2)
  let time=0
  /** Conduce `seconds` con el acelerador `throttle` (1 adelante, -1 atrás). */
  const drive=(seconds,throttle=1)=>{
    for(let t=0;t<seconds;t+=1/60){
      time+=1/60
      bat.restore();loader.restore()
      stepCar(s,{throttle,steer:0,brake:false},1/60,()=>true,TRACTOR)
      tractor.rotation.y=s.yaw
      loader.update(1/60,time,s.v)
      bat.update(1/60,time,()=>true)
      for(const g of people)assert.ok(g.position.toArray().every(Number.isFinite))
    }
  }
  return {tractor,people,bat,loader,s,heard,drive}
}

test('[F-TRA-01] El tractor es lento: no pasa de ~25 km/h y acelera menos que el coche',()=>{
  const s=createCarState({x:0,z:0},0),c=createCarState({x:0,z:0},0)
  for(let t=0;t<3;t+=1/60){stepCar(s,{throttle:1,steer:0,brake:false},1/60,()=>true,TRACTOR);stepCar(c,{throttle:1,steer:0,brake:false},1/60,()=>true,CAR)}
  assert.ok(s.v<c.v/2)
  for(let t=0;t<30;t+=1/60)stepCar(s,{throttle:1,steer:0,brake:false},1/60,()=>true,TRACTOR)
  assert.ok(s.v<=TRACTOR.top&&s.v*3.6>20&&s.v*3.6<=26,'km/h '+(s.v*3.6).toFixed(1))
})

test('[F-TRA-01] Aparcado en la arena, entre el paseo y la orilla',()=>{
  for(const {u} of tractorBody(0)){
    const x=parkTractor.x+u*Math.sin(parkTractor.yaw),z=parkTractor.z+u*Math.cos(parkTractor.yaw)
    assert.ok(z>walkZ(x)+3&&z<shore(x)-3)
  }
  assert.ok(onSand(parkTractor.x,parkTractor.z))
})

test('[F-TRA-02] La pala baja toca el suelo y arriba pasa por encima del capó',()=>{
  const low=bucketPose(0),high=bucketPose(1)
  assert.ok(low.floor>-.01&&low.floor<.1,'abajo, a ras de suelo: '+low.floor)
  assert.ok(high.floor>2.8,'arriba: '+high.floor)
  assert.ok(low.mouth>3&&high.mouth>2.5)
})

test('[F-TRA-02] Con la pala abajo se carga arena y G la vacía en un montón, que se puede volver a cargar',()=>{
  const {loader,drive,heard,people,tractor}=beach()
  people[0].position.z+=30 // fuera del camino
  drive(4)
  assert.equal(loader.state.load,1,'pala llena')
  assert.ok(heard.includes('scoop'))
  loader.toggle();drive(2.5,0)
  assert.equal(loader.state.height,1)
  assert.equal(loader.state.load,1,'arriba no se carga ni se pierde')
  assert.equal(loader.dump(),true)
  assert.equal(loader.dump(),false,'un vuelco a la vez')
  drive(1.5,0)
  assert.equal(loader.state.load,0);assert.equal(loader.state.piles,1);assert.ok(heard.includes('dump'))
  // Marcha atrás, pala abajo y adelante: se come el montón.
  loader.toggle();drive(2,0)
  const before=loader.piles[0].size
  tractor.position.x=loader.piles[0].x-bucketPose(0).mouth-1.5
  drive(3)
  assert.ok(loader.state.piles===0||loader.piles[0].size<before,'el montón mengua')
})

test('[F-TRA-03] La pala abajo arrastra a quien pilla; al dar marcha atrás cae y se levanta',()=>{
  const {loader,drive,people:[front,back],bat,heard}=beach()
  const animate=front.userData.animate
  drive(3.5)
  assert.equal(loader.state.carried,1,'lo lleva delante')
  assert.ok(loader.carrying(front)&&!loader.carrying(back))
  assert.ok(heard.includes('hit'))
  const x=front.position.x
  drive(1)
  assert.ok(front.position.x>x+1,'lo empuja con el tractor')
  assert.ok(front.rotation.x<-.3,'inclinado contra el cazo')
  drive(1.5,-1)
  assert.equal(loader.state.carried,0)
  assert.ok(bat.isDown(front),'se cae al soltarlo')
  drive(0.1,0);drive(5,0)
  assert.equal(bat.isDown(front),false,'se levanta')
  assert.equal(front.userData.animate,animate)
  assert.equal(front.rotation.x,0)
})

test('[F-TRA-03] Con la pala arriba lo levanta en el cazo; al vaciarla sale despedido',()=>{
  const {loader,drive,people:[front],bat}=beach()
  drive(3.5)
  assert.ok(loader.carrying(front))
  loader.toggle();drive(1.6,0)
  assert.ok(front.position.y>1.5,'en el cazo, en alto: y='+front.position.y.toFixed(2))
  assert.ok(loader.carrying(front),'parado con la pala arriba no se escurre')
  loader.dump();drive(.8,0)
  assert.equal(loader.state.carried,0)
  assert.ok(bat.isDown(front))
})
