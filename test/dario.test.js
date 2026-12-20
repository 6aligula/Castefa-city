import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createDario,PHRASES,SHOWS} from '../src/dario.js'
import {pickVoice,pitchFor,accent} from '../src/speech.js'
import {Solids,spawn,courts,dist} from '../src/geography.js'

function world(solids=new Solids()){
  const d=createDario(new T.Scene(),solids),player=new T.Vector3(spawn.x,0,spawn.z)
  const match={active:false,score:0,opponent:0,finished:false},heard=[]
  let time=0,said=0
  const run=(seconds,driving=false)=>{
    for(let t=0;t<seconds;t+=1/30){
      d.update(1/30,{time:time+=1/30,player,yaw:spawn.yaw,driving,match,court:courts[0]})
      if(d.state.said!==said){said=d.state.said;heard.push(d.state.topic)}
      assert.ok(d.person.position.toArray().every(Number.isFinite))
    }
  }
  return {d,player,match,heard,run}
}

test('Darío espera lejos, viene al acercarse a las pistas y se despide al irse',()=>{
  const {d,player,heard,run}=world()
  run(6)
  assert.equal(d.state.mode,'espera')
  player.set(-8,0,26)
  run(8)
  assert.equal(d.state.mode,'charla')
  assert.ok(dist(d.person.position,player)<3.5)
  run(45)
  for(const topic of ['saludo','pide','ego','saque','insulto'])assert.ok(heard.includes(topic),topic)
  player.set(10.4,0,25.6)
  run(1)
  assert.equal(d.state.mode,'vuelve')
  assert.equal(heard.at(-1),'adios')
  run(30)
  assert.equal(d.state.mode,'espera')
})

test('Darío no persigue al coche',()=>{
  const {d,player,run}=world()
  player.set(-8,0,26)
  run(8,true)
  assert.equal(d.state.mode,'espera')
})

test('Los pases a Darío: acierta dos, falla el tercero y la culpa es del otro',()=>{
  const {d,player,heard,run}=world()
  assert.equal(d.pass(),false)
  player.set(-8,0,26)
  run(8)
  for(const topic of ['buena','buena','mala']){
    assert.equal(d.pass(),true)
    assert.equal(d.pass(),false,'un solo balón a la vez')
    heard.length=0
    run(1.2)
    assert.equal(heard[0],topic)
    run(3)
  }
})

test('Darío comenta el partido desde la banda',()=>{
  const {d,player,match,heard,run}=world()
  player.set(-13,0,26)
  match.active=true
  run(1);match.score=1
  run(1);match.opponent=1
  run(1);match.score=5;match.finished=true
  run(1)
  assert.deepEqual(heard,['partido','punto','fallo','ganado'])
  assert.ok(Math.abs(d.person.position.z-courts[0].z)>4.6,'fuera de la pista')
  match.active=false
  run(4)
  assert.equal(d.state.mode,'charla')
})

test('Darío rodea las redes en vez de quedarse atascado',()=>{
  const solids=new Solids()
  for(const c of courts)solids.box(c.x,c.z,.2,9.5,0,2.4,'net')
  const {d,player,run}=world(solids)
  for(const x of [-12,-32,-54,-78,-33,-12]){
    player.set(x,0,26)
    run(14)
    assert.ok(dist(d.person.position,player)<3.5,'llega a x='+x+', está en '+d.person.position.x.toFixed(1)+','+d.person.position.z.toFixed(1))
  }
})

test('Frases cortas y voz local en español, mejor argentina',()=>{
  for(const list of Object.values(PHRASES))for(const p of list)assert.ok(p.length<62,p)
  const v=(lang,localService=true)=>({lang,localService})
  assert.equal(pickVoice([v('en-US'),v('es-ES'),v('es_AR'),v('es-MX')]).lang,'es_AR')
  const named=(name,lang)=>({name,lang,localService:true}),man=named('Juan','es-MX'),woman=named('Mónica','es-ES')
  assert.equal(pickVoice([woman,named('Reed (Spanish (Mexico))','es-MX'),man]),man,'mejor un hombre')
  assert.ok(pitchFor(woman)<pitchFor(man),'sin hombre, tono más grave')
  assert.equal(accent('Viste, pibe','es-US'),'vijte, pibe')
  assert.equal(accent('¡Ya llegó, vos y yo! Cincuenta'),'¡sha shegó, vos y sho! sincuenta')
  assert.equal(pickVoice([v('es-ES',false),v('en-GB')]),null)
})

test('Cada frase de Darío tiene su audio grabado y el estado lo indica',async()=>{
  const {existsSync}=await import('node:fs')
  const {clipFor}=await import('../src/dario.js')
  for(const [topic,list] of Object.entries(PHRASES))list.forEach((_,i)=>{
    const file=new URL('../public/media/voces/dario/'+clipFor(topic,i).split('/').pop(),import.meta.url)
    assert.ok(existsSync(file),topic+' '+(i+1)+': falta '+file.pathname)
  })
  const {d,player,run}=world()
  player.set(-8,0,26)
  run(14)
  const i=PHRASES[d.state.topic].indexOf(d.state.phrase)
  assert.equal(d.state.clip,clipFor(d.state.topic,i))
})

test('Escena «chica»: pelotea con ella, se luce al vernos y luego nos susurra',()=>{
  const d=createDario(new T.Scene(),new Solids(),{pickScene:()=>'chica'}),c=courts[0]
  const player=new T.Vector3(c.x,0,c.z-30),match={active:false,score:0,opponent:0,finished:false},heard=[]
  let time=0,said=0
  const run=s=>{for(let t=0;t<s;t+=1/30){
    d.update(1/30,{time:time+=1/30,player,yaw:0,driving:false,match,court:c})
    if(d.state.said!==said){said=d.state.said;heard.push(d.state.topic)}
    assert.ok(d.girl.person.position.toArray().every(Number.isFinite))
  }}
  run(15)
  assert.equal(d.state.scene,'chica');assert.equal(d.state.mode,'juega');assert.equal(d.girl.state.mode,'juega')
  assert.ok(d.girl.state.touches>=6,'se pasan el balón: '+d.girl.state.touches)
  assert.ok(heard.includes('piropo')&&!heard.includes('espera'),heard.join())
  // Llegamos a la pista: se luce delante de nosotros y después viene.
  heard.length=0
  player.set(c.x+9,0,c.z+3)
  run(1)
  assert.equal(d.state.mode,'lucirse')
  run(40)
  assert.deepEqual(heard.slice(0,SHOWS),Array(SHOWS).fill('lucirse'))
  assert.equal(heard[SHOWS],'susurro','lo primero que nos dice, por lo bajo')
  assert.equal(d.state.mode,'charla');assert.equal(d.girl.state.mode,'sentada')
  assert.ok(heard.filter(t=>t==='susurro').length>=2,'vuelve a susurrar mientras ella está: '+heard.join())
  assert.ok(dist(d.girl.person.position,{x:c.x+1.8,z:c.z+6.6})<.2,'sentada en la arena')
  // Nos vamos: se despide y vuelve al peloteo.
  heard.length=0
  player.set(c.x,0,c.z-40)
  run(30)
  assert.equal(heard[0],'adios');assert.equal(d.state.mode,'juega');assert.equal(d.girl.state.mode,'juega')
})

test('Escena «chica»: un batazo acaba con el peloteo',()=>{
  const d=createDario(new T.Scene(),new Solids(),{pickScene:()=>'chica'}),c=courts[0]
  const player=new T.Vector3(c.x+6,0,c.z+1),match={active:false,score:0,opponent:0,finished:false}
  let time=0
  const run=s=>{for(let t=0;t<s;t+=1/30)d.update(1/30,{time:time+=1/30,player,yaw:0,driving:false,match,court:c})}
  run(2)
  assert.equal(d.strike(player),true)
  assert.equal(d.girl.state.mode,'sentada')
  run(6)
  assert.notEqual(d.state.mode,'juega')
})
