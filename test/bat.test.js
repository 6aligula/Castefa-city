import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createBat,REACH,STABS,REVIVE} from '../src/bat.js'
import {createDario,MAIMS,DARIO_STABS} from '../src/dario.js'
import {createPerson} from '../src/actors.js'
import {tumble,TUMBLE} from '../src/physics.js'
import {Solids,courts,dist} from '../src/geography.js'

function street(solids=new Solids(),special,scene){
  const player=createPerson(0),people=[createPerson(5),createPerson(6)],heard=[]
  people[0].position.set(0,.04,1.8);people[1].position.set(0,.04,-REACH-1)
  const bat=createBat(player,{people,solids,sound:s=>heard.push(s),special,scene})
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
      assert.ok(dario.state.down&&dario.person.rotation.x<-1.5);assert.equal(heard[0],i>=MAIMS&&i<MAIMS+2?'brazo':'golpe')
      run(3)
      assert.equal(dario.state.down,false);assert.equal(dario.person.rotation.x,0)
    }
    heard.length=0;run(120)
    assert.equal(dario.state.mode,'charla')
    return heard.filter(t=>t==='insulto'||t==='golpe'||t==='brazo').length
  }
  const calm=insults(0),angry=insults(1),furious=insults(8)
  assert.ok(calm<angry&&angry<furious,[calm,angry,furious].join(' < '))
})

test('Con bate, Darío es inmortal: cincuenta batazos, también en el suelo, y sigue hablando',()=>{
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

test('Del cuarto batazo en adelante, Darío pierde un brazo, que vuela y se queda en la arena',()=>{
  const scene=new T.Scene(),dario=createDario(scene,new Solids()),player=new T.Vector3(-8,0,26)
  const match={active:false,score:0,opponent:0,finished:false}
  let time=0
  const run=s=>{for(let t=0;t<s;t+=1/30)dario.update(1/30,{time:time+=1/30,player,yaw:0,driving:false,match,court:courts[0]})}
  const {limbs}=dario.person.userData,arm=s=>limbs.find(l=>l.s===s).arm.scale.x
  const pieces=scene.children.filter(m=>m.isMesh&&m.geometry.attributes.kind&&!m.isSkinnedMesh)
  assert.equal(pieces.length,2,'los dos brazos sueltos ya existen, ocultos')
  assert.ok(pieces.every(m=>!m.visible&&m.geometry.index.count>300),'cada brazo tiene su malla')
  run(8)
  const meshes=scene.children.length
  const hit=()=>{while(!dario.strike(player))run(.1);run(4.5)}
  for(let i=0;i<MAIMS;i++)hit()
  assert.equal(dario.state.lost,0,'tres batazos los aguanta entero')
  assert.equal(arm(-1),1)
  hit()
  assert.equal(dario.state.lost,1);assert.ok(arm(-1)<.01);assert.equal(arm(1),1)
  const [left]=pieces
  assert.ok(left.visible&&left.position.y<.1,'el brazo acaba en la arena')
  assert.ok(Math.hypot(left.position.x-dario.person.position.x,left.position.z-dario.person.position.z)<12)
  const rest=left.position.clone()
  run(5);assert.ok(left.position.equals(rest),'y ahí se queda')
  hit()
  assert.equal(dario.state.lost,2);assert.ok(arm(1)<.01)
  for(let i=0;i<4;i++)hit()
  assert.equal(dario.state.lost,2,'sin brazos no pierde nada más')
  assert.equal(scene.children.length,meshes,'no se crean mallas por golpe')
  assert.equal(dario.state.down,false);assert.equal(dario.state.mode,'charla')
})

test('La motosierra tumba al de delante, con su ruido, y se queda en la mano',()=>{
  const {people:[near,far],bat,heard,run}=street()
  assert.equal(bat.swing('saw'),true)
  assert.equal(bat.swing('bat'),false,'un golpe a la vez')
  assert.equal(bat.state.tool,'saw')
  run(1.2)
  assert.deepEqual(heard,['saw','tajo'])
  assert.equal(bat.state.hits,1)
  assert.ok(near.rotation.x<-1.5,'tumbado');assert.equal(far.rotation.x,0)
  assert.equal(bat.state.held,'saw');assert.ok(bat.saw.visible&&!bat.bat.visible)
  run(6)
  assert.equal(bat.state.held,'');assert.ok(!bat.saw.visible)
  assert.equal(bat.isDown(near),false)
})

test('La motosierra le arranca un brazo a Darío en cada tajo, desde el primero',()=>{
  const scene=new T.Scene(),dario=createDario(scene,new Solids()),player=new T.Vector3(-8,0,26)
  const match={active:false,score:0,opponent:0,finished:false}
  let time=0,said=0
  const heard=[]
  const run=s=>{for(let t=0;t<s;t+=1/30){
    dario.update(1/30,{time:time+=1/30,player,yaw:0,driving:false,match,court:courts[0]})
    if(dario.state.said!==said){said=dario.state.said;heard.push(dario.state.topic)}
  }}
  run(8)
  heard.length=0
  assert.equal(dario.strike(player,'saw'),true)
  assert.equal(dario.state.lost,1)
  run(1.5);assert.equal(heard[0],'brazo')
  run(3)
  dario.strike(player,'saw');run(4.5)
  assert.equal(dario.state.lost,2)
  heard.length=0
  dario.strike(player,'saw');run(1.5)
  assert.equal(dario.state.lost,2);assert.equal(heard[0],'golpe','sin brazos, protesta como siempre')
})

test('F-COC-05 Un atropello tumba a la persona lejos del coche y se levanta',()=>{
  const {people:[near],bat,run}=street()
  const car=new T.Vector3(0,0,-1)
  bat.knock(near,car)
  assert.ok(bat.isDown(near))
  run(.6)
  assert.ok(near.position.z>1.8+1,'sale despedida hacia delante del coche')
  run(TUMBLE.up+6)
  assert.ok(!bat.isDown(near))
})

test('F-ARM-01 Con cinco pinchazos de punzón, cualquiera se muere y se queda tirado hasta que te alejas',()=>{
  const scene=new T.Scene(),{player,people:[near,far],bat,heard,run}=street(new Solids(),undefined,scene)
  assert.equal(STABS,5)
  for(let i=1;i<STABS;i++){
    assert.equal(bat.swing('awl'),true);run(.6)
    assert.equal(bat.state.hits,i)
    assert.equal(bat.isDown(near),false,'los primeros pinchazos no lo tumban')
    assert.equal(bat.isDead(near),false)
  }
  assert.equal(bat.state.held,'awl');assert.ok(bat.awl.visible,'el punzón, en la mano')
  bat.swing('awl');run(.6)
  assert.ok(bat.isDead(near),'al quinto, muerto')
  assert.ok(heard.includes('muere')&&heard.filter(h=>h==='pincha').length===STABS)
  run(20)
  assert.ok(bat.isDown(near)&&near.rotation.x<-1.5,'muerto no se levanta')
  bat.swing('awl');run(.6)
  assert.equal(bat.state.hits,STABS,'a un muerto ya no se le pincha')
  assert.equal(far.rotation.x,0)
  player.position.set(0,0,-REVIVE-20);run(.1)
  assert.equal(bat.isDead(near),false,'lejos, revive');assert.equal(bat.isDown(near),false)
  assert.equal(near.rotation.x,0)
})

test('F-ARM-02 Los demás sangran como Darío: el bate, pasados MAIMS golpes, y la motosierra, siempre, arrancan un brazo',()=>{
  const scene=new T.Scene(),{player,people:[near],bat,run}=street(new Solids(),undefined,scene)
  const arm=s=>near.userData.limbs.find(l=>l.s===s).arm.scale.x
  const hit=tool=>{while(!bat.swing(tool))run(.1);run(.7);player.position.set(0,0,0);player.rotation.y=0;run(5);near.position.set(0,.04,1.8)}
  for(let i=0;i<MAIMS;i++)hit('bat')
  assert.equal(arm(-1),1,'tres batazos, entero')
  assert.ok(bat.wounds.get(near).bleeds,'sangra')
  hit('bat')
  assert.ok(arm(-1)<.01,'al cuarto, sin brazo')
  hit('saw')
  assert.ok(arm(1)<.01,'la motosierra le quita el otro')
})

test('F-ARM-03 Darío se muere con cinco pinchazos, se calla, y revive al volver de lejos',()=>{
  const scene=new T.Scene(),dario=createDario(scene,new Solids()),player=new T.Vector3(-8,0,26)
  const match={active:false,score:0,opponent:0,finished:false}
  let time=0
  const run=s=>{for(let t=0;t<s;t+=1/30)dario.update(1/30,{time:time+=1/30,player,yaw:0,driving:false,match,court:courts[0]})}
  run(8)
  for(let i=1;i<DARIO_STABS;i++){
    assert.equal(dario.strike(player,'awl'),true);run(1)
    assert.equal(dario.state.dead,false);assert.equal(dario.state.down,false,'el punzón no lo tumba')
  }
  assert.equal(dario.state.lost,0,'ni le arranca brazos')
  assert.equal(dario.strike(player,'awl'),true)
  assert.ok(dario.state.dead)
  const said=dario.state.said
  run(30)
  assert.ok(dario.state.down&&dario.person.rotation.x<-1.5,'muerto en el suelo')
  assert.equal(dario.state.said,said,'callado');assert.equal(dario.state.phrase,'')
  assert.equal(dario.strike(player,'bat'),false,'a un muerto no se le pega')
  player.set(-8,0,-80);run(1)
  assert.equal(dario.state.dead,false);assert.equal(dario.person.rotation.x,0)
  player.set(-8,0,26);run(10)
  assert.ok(dario.state.said>said,'vuelve a hablar')
})
