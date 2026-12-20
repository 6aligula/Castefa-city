/** Luz del atardecer (src/daylight.js). Cubre F-MUN-11 de docs/FUNCIONALIDADES.md. */
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {daylight,DUSK_SECONDS} from '../src/daylight.js'

test('F-MUN-11 El sol baja hacia el oeste y la luz se vuelve dorada',()=>{
  let prev=daylight(0)
  assert.ok(prev.dir[1]>.6,'alto a las 17:30')
  assert.ok(prev.dir[2]>.6,'hacia el mar (sur) al principio')
  for(let t=60;t<=DUSK_SECONDS;t+=60){
    const now=daylight(t)
    assert.ok(now.dir[1]<=prev.dir[1]+1e-9,'la elevación no sube')
    assert.ok(Math.abs(Math.hypot(...now.dir)-1)<1e-9)
    prev=now
  }
  const end=daylight(DUSK_SECONDS)
  assert.ok(end.dir[1]>.05&&end.dir[1]<.15,'bajo pero sobre el horizonte')
  assert.ok(end.dir[0]<-.9,'por el oeste')
  assert.ok(end.sun[2]<.5,'luz cálida')
  assert.deepEqual(daylight(1e6),end)
})
