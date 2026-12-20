import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createBat,REACH} from '../src/bat.js'
import {createDario} from '../src/dario.js'
import {createPerson} from '../src/actors.js'
import {tumble,TUMBLE} from '../src/physics.js'
import {Solids,courts,dist} from '../src/geography.js'

function street(solids=new Solids(),special){
  const player=createPerson(0),people=[createPerson(5),createPerson(6)],heard=[]
  people[0].position.set(0,.04,1.8);people[1].position.set(0,.04,-REACH-1)
  const bat=createBat(player,{people,solids,sound:s=>heard.push(s),special})
  let time=0
  /** life: lo que hace life.js con la gente en cada fotograma. */
  const run=(seconds,life=()=>{},each=()=>{})=>{
    for(let t=0;t<seconds;t+=1/60){
      time+=1/60
      bat.restore();life(1/60,time);bat.update(1/60,time,()=>true);each()
      for(const g of people)assert.ok(g.position.toArray().every(Number.isFinite))
    }
  }
  return {player,people,bat,heard,run}
}

test('La caída acaba tumbado y después de pie',()=>{
  assert.equal(tumble(0).tilt,-0)
  assert.ok(Math.abs(tumble(1.5).tilt+Math.PI/2)<1e-9)
  const end=tumble(TUMBLE.up)
  assert.ok(end.done&&Math.abs(end.tilt)<1e-9&&Math.abs(end.lift)<1e-9)
})

test('El bate tumba al de delante, que se levanta y vuelve a su sitio',()=>{
  const {people:[near,far],bat,heard,run}=street()
  const animate=near.userData.animate
  assert.equal(bat.swing(),true)
  assert.equal(bat.swing(),false,'un golpe a la vez')
  run(1.2)
  assert.deepEqual(heard,['swing','bat'])
  assert.equal(bat.state.hits,1)
  assert.ok(near.rotation.x<-1.5,'tumbado');assert.ok(near.position.z>3)
  assert.equal(far.rotation.x,0,'el que está lejos ni se entera')
  bat.swing();run(.8)
  assert.equal(bat.state.hits,1,'en el suelo no se le pega')
  run(5)
  assert.equal(bat.isDown(near),false)
  assert.ok(Math.abs(near.position.z-1.8)<1e-6&&near.rotation.x===0)
  assert.equal(near.userData.animate,animate)
})

test('Quien iba andando alcanza su camino sin saltos',()=>{
  const {people:[near],bat,run}=street()
  let x=0;const last=new T.Vector3()
  bat.swing()
  run(.1,dt=>near.position.set(x+=1.3*dt,.04,1.8));last.copy(near.position)
  run(9,dt=>near.position.set(x+=1.3*dt,.04,1.8),()=>{
    assert.ok(dist(near.position,last)<.2,'salto de '+dist(near.position,last).toFixed(2)+' m')
    last.copy(near.position)
  })
  assert.equal(bat.isDown(near),false)
})

test('Nadie atraviesa una pared al caer, y el golpe al aire no cuenta',()=>{
  const solids=new Solids()
  solids.box(0,3,6,1,0,3,'wall')
  const {people:[near],bat,heard,run}=street(solids)
  bat.swing();run(1.2)
  assert.equal(bat.state.hits,1)
  assert.ok(near.position.z<2.5)
  near.visible=false
  run(6);heard.length=0;bat.swing();run(1)
  assert.deepEqual(heard,['swing'])
})

test('Darío cae, protesta desde el suelo y con cada batazo insulta más',()=>{
  const insults=hits=>{
    const solids=new Solids(),dario=createDario(new T.Scene(),solids),player=new T.Vector3(-8,0,26)
    const match={active:false,score:0,opponent:0,finished:false},heard=[]
    let time=0,said=0
    const run=s=>{for(let t=0;t<s;t+=1/30){
      dario.update(1/30,{time:time+=1/30,player,yaw:0,driving:false,match,court:courts[0]})
      if(dario.state.said!==said){said=dario.state.said;heard.push(dario.state.topic)}
    }}
    run(8)
    for(let i=0;i<hits;i++){
      heard.length=0
      assert.equal(dario.strike(player),true)
      assert.equal(dario.strike(player),false,'ya está en el suelo')
      assert.equal(dario.pass(),false)
      run(1.5)
      assert.ok(dario.state.down&&dario.person.rotation.x<-1.5);assert.equal(heard[0],'golpe')
      run(3)
      assert.equal(dario.state.down,false);assert.equal(dario.person.rotation.x,0)
    }
    heard.length=0;run(120)
    assert.equal(dario.state.mode,'charla')
    return heard.filter(t=>t==='insulto'||t==='golpe').length
  }
  const calm=insults(0),angry=insults(1),furious=insults(8)
  assert.ok(calm<angry&&angry<furious,[calm,angry,furious].join(' < '))
})

test('Darío es inmortal: cincuenta batazos, también en el suelo, y sigue hablando',()=>{
  const scene=new T.Scene(),dario=createDario(scene,new Solids()),player=new T.Vector3(-8,0,26)
  const match={active:false,score:0,opponent:0,finished:false}
  let time=0
  const run=s=>{for(let t=0;t<s;t+=1/30)dario.update(1/30,{time:time+=1/30,player,yaw:0,driving:false,match,court:courts[0]})}
  run(8)
  const meshes=scene.children.length
  for(let i=0;i<50;i++){
    const said=dario.state.said
    while(!dario.strike(player))run(.1)
    run(1.2)
    assert.ok(dario.state.said>said,'insulta tras cada golpe')
  }
  assert.equal(dario.state.hits,50)
  assert.equal(scene.children.length,meshes,'la sangre no crea mallas nuevas')
  run(6)
  assert.equal(dario.state.down,false);assert.equal(dario.state.mode,'charla')
  const said=dario.state.said;run(20)
  assert.ok(dario.state.said>said+3)
})
