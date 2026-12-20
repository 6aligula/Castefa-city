import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {parseGeo,project,Solids,inside,COURT,spawn,shore,walkZ,parkCar} from '../src/geography.js'
import {createVolley} from '../src/volley.js'
import {createPerson,createCar} from '../src/actors.js'
import {makeTracks} from '../src/tracks.js'

const data=JSON.parse(readFileSync(new URL('../public/geo/castelldefels.json',import.meta.url)))
const levels=JSON.parse(readFileSync(new URL('../public/geo/levels.json',import.meta.url)))

test('Datos geográficos, procedencia de las alturas y orientación de la playa',()=>{
  const geo=parseGeo(data)
  assert.deepEqual(project(data.origin),[0,0])
  assert.ok(geo.buildings.length>3000)
  assert.ok(geo.roads.some(r=>r.name==='Avinguda dels Banys'))
  assert.ok(geo.roads.some(r=>r.name==='Passeig Marítim'))
  assert.ok(inside(0,0,geo.buildings.find(o=>o.id===221573938).p))
  const pitch=geo.pitches.find(o=>o.id===1164176003)
  assert.equal(pitch.type,'beachvolleyball')
  assert.ok(Math.abs(pitch.z-COURT.z)<2)
  assert.ok(COURT.x<0)
  for(const z of [COURT.z-4,COURT.z+4,spawn.z]){
    assert.ok(z>walkZ(COURT.x)&&z<shore(COURT.x))
  }
  const osm=new Map(data.buildings.map(o=>[o.id,o.levels]))
  for(const [id,n] of Object.entries(levels)){
    assert.equal(osm.get(Number(id)),0)
    assert.ok(Number.isInteger(n)&&n>0)
  }
  assert.ok(Object.keys(levels).length>2500)
  for(const pos of [spawn,parkCar]){
    assert.ok(!geo.buildings.some(o=>inside(pos.x,pos.z,o.p)))
  }
})

test('Colisiones por altura y radio, en el límite entre celdas del mapa',()=>{
  const solids=new Solids()
  solids.box(16,16,2,6,0,4)
  assert.equal(solids.blocked(14.8,16,.22),true)
  assert.equal(solids.blocked(14.7,16,.25),false)
  assert.equal(solids.blocked(16,16,.3,4.1),false)
  solids.box(-32,-32,.2,9,Math.PI*.5,2.4,'net')
  assert.equal(solids.blocked(-34,-32),true)
  assert.equal(solids.blocked(-34,-32,.2,1.3,true),false)
  assert.equal(solids.blocked(-32,-34),false)
})

test('Los vehículos y los pasos no generan matrices inválidas',()=>{
  const car=createCar(),p=createPerson(),scene=new T.Scene()
  const tracks=makeTracks(scene)
  for(let i=0;i<400;i++){
    car.userData.animate(i*.05,i%2?7:-2,Math.cos(i))
    p.position.set(i*.3,.01,25)
    p.userData.animate(i*.05,6,'run')
    tracks(i*.05,.05,p,6,true)
  }
  assert.equal(scene.children[0].count,38)
  assert.ok(scene.children[0].instanceMatrix.array.every(Number.isFinite))
  car.updateMatrixWorld(true)
  car.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
  tracks(60,.05,p,0,false)
  assert.equal(scene.children[0].count,0)
})

for(const fps of [15,30,60,144]){
  for(const returns of [false,true]){
    test('Partido a '+fps+' fps, '+(returns?'con remates':'sin devoluciones'),()=>{
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,16/9,.1,1000),p=createPerson()
      const v=createVolley(scene,COURT),s=v.getState()
      v.update(1/fps,{},camera,p)
      assert.equal(s.active,false)
      v.start()
      const dt=1/fps
      let prevScore=0
      for(let f=0;f<fps*150&&!s.finished;f++){
        // Transform the actor back into court coordinates for a deterministic receiving player.
        const dx=s.targetX-(COURT.z-p.position.z),dz=s.targetZ-(p.position.x-COURT.x)
        const receive=returns&&s.phase==='defend'
        const hit=s.phase==='serve'||receive&&s.timeToHit<.29
        v.update(dt,{hit,x:receive&&Math.abs(dx)>.17?Math.sign(dx):0,z:receive&&Math.abs(dz)>.17?Math.sign(dz):0},camera,p)
        assert.ok(camera.position.toArray().every(Number.isFinite))
        assert.ok(s.score+s.opponent>=prevScore)
        prevScore=s.score+s.opponent
      }
      assert.equal(s.finished,true)
      assert.equal(returns?s.score:s.opponent,5)
      assert.ok(Math.min(s.score,s.opponent)<5)
      for(let i=0;i<fps;i++)v.update(dt,{},camera,p)
      v.update(dt,{hit:true},camera,p)
      assert.equal(s.phase,'serve')
      assert.equal(s.score+s.opponent,0)
      v.stop()
      assert.equal(s.active,false)
      assert.equal(s.phase,'idle')
      const at=p.position.clone()
      v.update(dt,{hit:true},camera,p)
      assert.deepEqual(p.position,at)
    })
  }
}

test('Las cuatro pistas se activan desde su propia línea de saque',async ()=>{
  const {courts,nearestCourt}=await import('../src/geography.js')
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,16/9,.1,1000),p=createPerson()
  assert.equal(courts.length,4)
  for(const [i,court] of courts.entries()){
    const v=createVolley(scene,{...court,training:i===0})
    v.start()
    v.update(.016,{x:0,z:0},camera,p)
    assert.equal(nearestCourt(p.position),court)
    assert.ok(Math.abs(p.position.x-court.x-8.3)<1e-6)
    assert.equal(v.getState().phase,'serve')
    v.update(.016,{x:0,z:0,hit:true},camera,p)
    for(let n=0;n<28;n++)v.update(.016,{x:0,z:0},camera,p)
    assert.equal(v.getState().phase,'attack')
    v.stop()
    assert.equal(v.getState().active,false)
  }
})
