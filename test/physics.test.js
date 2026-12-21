/**
 * Física del peatón y del coche (src/physics.js). Cubre F-FIS-* de
 * docs/FUNCIONALIDADES.md. Cada test simula en tiempo fijo y comprueba
 * magnitudes reales: alturas, velocidades y distancias de frenado.
 */
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createWalker,stepWalker,WALKER,SURFACES,GRAVITY,createCarState,stepCar,CAR,carGap,carsTouch} from '../src/physics.js'

const open={canMove:()=>true}
const run=(s,input,seconds,env=open,dt=1/60)=>{
  const out=[]
  for(let t=0;t<seconds;t+=dt)out.push(stepWalker(s,input,dt,env))
  return out
}

test('F-FIS-01 El peatón acelera con inercia hasta su velocidad y frena al soltar',()=>{
  const s=createWalker({x:0,y:0,z:0})
  const first=stepWalker(s,{x:0,z:1},1/60,open)
  assert.ok(first.speed<WALKER.walk*.5,'no arranca a velocidad máxima')
  run(s,{x:0,z:1},1)
  assert.ok(Math.abs(s.vz-WALKER.walk)<1e-6)
  run(s,{x:0,z:1,run:true},1)
  assert.ok(Math.abs(s.vz-WALKER.run)<1e-6,'correr es más rápido que andar')
  run(s,{x:0,z:0},.5)
  assert.equal(Math.hypot(s.vx,s.vz),0)
})

test('F-FIS-02 La arena seca frena y resta agarre',()=>{
  const sand={...open,surface:()=>SURFACES.sand}
  const a=createWalker({x:0,y:0,z:0}),b=createWalker({x:0,y:0,z:0})
  run(a,{x:1,z:0,run:true},.15)
  run(b,{x:1,z:0,run:true},.15,sand)
  assert.ok(b.vx<a.vx)
  run(b,{x:1,z:0,run:true},2,sand)
  assert.ok(Math.abs(b.vx-WALKER.run*SURFACES.sand.speed)<1e-6)
})

test('F-FIS-03 El salto sigue una parábola con gravedad real y aterriza',()=>{
  const s=createWalker({x:0,y:0,z:0})
  const jumped=stepWalker(s,{x:0,z:0,jump:true},1/240,open)
  assert.equal(jumped.jumped,true)
  let top=0,landed=0,time=0
  while(time<2){const e=stepWalker(s,{x:0,z:0},1/240,open);top=Math.max(top,s.lift);time+=1/240;if(e.landed){landed=e.landed;break}}
  const expected=WALKER.jumpSpeed**2/(2*GRAVITY)
  assert.ok(Math.abs(top-expected)<.02,'altura '+top)
  assert.ok(Math.abs(time-2*WALKER.jumpSpeed/GRAVITY)<.02,'tiempo de vuelo '+time)
  assert.ok(landed>3,'impacto al aterrizar')
  assert.equal(s.grounded,true)
  assert.equal(s.lift,0)
})

test('F-FIS-04 No hay doble salto, pero sí margen de reacción y memoria de pulsación',()=>{
  const s=createWalker({x:0,y:0,z:0})
  stepWalker(s,{x:0,z:0,jump:true},1/60,open)
  run(s,{x:0,z:0},.2)
  const again=stepWalker(s,{x:0,z:0,jump:true},1/60,open)
  assert.equal(again.jumped,false)
  // Pulsar justo antes de tocar el suelo salta al aterrizar.
  while(!(s.vy<0&&s.lift<.15))stepWalker(s,{x:0,z:0},1/60,open)
  stepWalker(s,{x:0,z:0,jump:true},1/60,open)
  let jumps=0
  for(let i=0;i<12;i++)if(stepWalker(s,{x:0,z:0},1/60,open).jumped)jumps++
  assert.equal(jumps,1)
})

test('F-FIS-05 Las paredes detienen al peatón y permiten deslizarse a lo largo',()=>{
  const wall={canMove:(x)=>x<1}
  const s=createWalker({x:0,y:0,z:0})
  run(s,{x:.7,z:.7},2,wall)
  assert.ok(s.pos.x<1)
  assert.ok(s.pos.z>3,'se desliza por la pared')
  assert.equal(s.vx,0)
})

test('F-FIS-06 El coche acelera de 0 a 100 en unos 5 s y no pasa de su velocidad máxima',()=>{
  const s=createCarState({x:0,z:0},0),ok=()=>true
  let t=0
  while(s.v<27.7&&t<20){stepCar(s,{throttle:1,steer:0},1/60,ok);t+=1/60}
  assert.ok(t>3&&t<9,'0-100 en '+t.toFixed(1)+' s')
  for(let i=0;i<3000;i++)stepCar(s,{throttle:1,steer:0},1/60,ok)
  assert.ok(s.v<=CAR.top)
})

test('F-FIS-07 Frenar detiene el coche sin meter la marcha atrás',()=>{
  const s=createCarState({x:0,z:0},0),ok=()=>true
  s.v=20
  let d=0
  for(let i=0;i<600&&s.v>0;i++){const z=s.pos.z;stepCar(s,{throttle:-1,steer:0},1/60,ok);d+=s.pos.z-z}
  assert.ok(s.v<=0&&s.v>-.2,'se detiene: '+s.v)
  assert.ok(d>12&&d<30,'distancia de frenado '+d.toFixed(1)+' m desde 72 km/h')
  for(let i=0;i<30;i++)stepCar(s,{throttle:-1,steer:0},1/60,ok)
  assert.ok(s.v<-1,'con el coche parado, la misma tecla da marcha atrás')
})

test('F-FIS-08 El coche gira menos a más velocidad y rebota al chocar',()=>{
  const turn=v=>{const s=createCarState({x:0,z:0},0);s.v=v;s.steer=1;stepCar(s,{throttle:0,steer:1},.1,()=>true);return s.yaw/v}
  assert.ok(turn(25)<turn(5),'subviraje a alta velocidad')
  const s=createCarState({x:0,z:0},0);s.v=10
  const e=stepCar(s,{throttle:1,steer:0},1/60,()=>false)
  assert.ok(Math.abs(e.impact-10)<.2)
  assert.ok(s.v<0&&s.v>-3)
  assert.equal(s.pos.z,0)
})

test('F-FIS-10 En el mar el agua frena y el cuerpo se hunde con la profundidad',async ()=>{
  const {waterDepth,shore,WADE}=await import('../src/geography.js')
  assert.equal(waterDepth(0,shore(0)-1),0)
  assert.ok(waterDepth(0,shore(0)+3)>.2)
  assert.ok(waterDepth(0,shore(0)+WADE)<=.95)
  const dry=createWalker({x:0,y:0,z:0}),wet=createWalker({x:0,y:0,z:0})
  run(dry,{x:1,z:0},2,{...open,surface:()=>SURFACES.sand})
  run(wet,{x:1,z:0},2,{...open,surface:()=>SURFACES.water})
  assert.ok(wet.vx<dry.vx*.6)
})

test('F-COC-04 La carrocería choca con otro coche y con una persona delante',()=>{
  const a={x:0,z:0,yaw:0}
  assert.ok(carsTouch(a,{x:0,z:4.1,yaw:0}),'uno detrás de otro, pegados')
  assert.ok(!carsTouch(a,{x:0,z:4.4,yaw:0}),'con hueco')
  assert.ok(carsTouch(a,{x:1.7,z:0,yaw:Math.PI}),'de lado')
  assert.ok(carGap(0,0,0,0,2.3)<.3,'persona delante del parachoques')
  assert.ok(carGap(0,0,Math.PI/2,0,2.3)>1,'girado, ya no la toca')
  // El coche no atraviesa a otro parado delante.
  const s=createCarState({x:0,y:0,z:0},0)
  for(let t=0;t<4;t+=1/60)stepCar(s,{throttle:1,steer:0,brake:false},1/60,(x,z,yaw)=>!carsTouch({x,z,yaw},{x:0,z:12,yaw:0}))
  assert.ok(s.pos.z<12-4.2,'se queda detrás')
})
