import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { strict as assert } from 'node:assert'

/**
 * Prueba de funcionalidades en navegador. Recorre docs/FUNCIONALIDADES.md:
 * cada paso indica entre corchetes el identificador que comprueba.
 *
 * AGENTE CODIFICADOR: si añades una funcionalidad, añade aquí su paso (o un
 * test unitario) y su fila en docs/FUNCIONALIDADES.md. Uso: `npm run check`.
 * Lee el estado del juego con window.castefa.state() (solo lectura).
 */

const offline = pathToFileURL(resolve('Castefa-City.html')).href
const target = process.env.DEMO_URL || offline
const mobile = process.argv.includes('--mobile')
const dir = 'test-results/' + (mobile ? 'mobile' : 'desktop')
await mkdir(dir,{recursive:true})
const launch = extra => chromium.launch({args:['--enable-unsafe-swiftshader'],...extra})
// Sin CHROMIUM_PATH se usa el Chromium de Playwright y, si no está instalado, Chrome.
const browser = process.env.CHROMIUM_PATH
  ? await launch({executablePath:process.env.CHROMIUM_PATH})
  : await launch({}).catch(() => launch({channel:'chrome'}))
try {
  const page = await browser.newPage({
    viewport: mobile ? {width:390,height:844} : {width:1366,height:768},
    hasTouch:mobile,isMobile:mobile,offline:target===offline
  })
  const errors = []
  page.on('pageerror', err => {console.error(err); errors.push(String(err))})
  page.on('console', msg => {if(msg.type()==='error')errors.push(msg.text())})
  page.on('request', request => {
    if(target===offline && /^https?:/.test(request.url()))errors.push('Petición externa en modo sin conexión')
  })
  const key=s=>page.keyboard.press(s)
  const click=s=>page.locator(s).click()
  const capture=async (name)=>{
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
    await page.screenshot({path:dir+'/'+name+'.jpg',quality:94})
    console.log(name,await page.locator('#zone').textContent())
  }
  const go=async i=>{
    await page.locator('#destinations button').nth(i).click()
    await page.locator('#mapScreen').waitFor({state:'hidden'})
  }
  // La escena de Darío va a suertes: el recorrido principal fija «espera».
  await page.goto(target+'?escena=espera')
  await page.locator('#loading').waitFor({state:'hidden',timeout:30000})
  const state = () => page.evaluate(() => window.castefa.state())
  const hold = async (keys, ms) => {
    for (const k of keys) await page.keyboard.down(k)
    await page.waitForTimeout(ms)
    for (const k of keys.reverse()) await page.keyboard.up(k)
  }
  await capture('playa')
  assert.equal(await page.locator('#beacon').isVisible(),true)
  if(!mobile){
    // [F-FIS-03] Salto: sube y vuelve al suelo.
    await key('Space')
    await page.waitForTimeout(150)
    assert.ok((await state()).lift>.2,'el salto despega')
    await page.waitForTimeout(1200)
    const landed=await state()
    assert.equal(landed.lift,0);assert.equal(landed.grounded,true)
    // [F-FIS-01] Correr es más rápido que andar, y al soltar se para.
    await page.keyboard.down('w');await page.waitForTimeout(700)
    const walking=(await state()).speed
    await page.keyboard.down('Shift');await page.waitForTimeout(700)
    const running=(await state()).speed
    await page.keyboard.up('Shift');await page.keyboard.up('w')
    await page.waitForTimeout(500)
    assert.ok(walking>2&&running>walking*1.3,'andar '+walking.toFixed(1)+' correr '+running.toFixed(1))
    assert.ok((await state()).speed<.1,'se detiene al soltar')
    // [F-FIS-10] Desde el inicio, A lleva hacia el mar: el agua frena y hunde el cuerpo.
    await hold(['a'],12000)
    const sea=await state()
    assert.ok(sea.player.y<-.3,'dentro del agua: y='+sea.player.y.toFixed(2))
    await capture('mar')
    await key('Escape')
    await click('#reset')
  }
  await click('#audio')
  await click('#minimap')
  await capture('mapa')
  await go(0)
  await click('#use')
  await capture('voley')
  await click('#audio')
  assert.equal(await page.locator('#call').textContent(),'Tu saque')
  if(mobile)await page.tap('#tap')
  else await key('Space')
  await page.waitForFunction(()=>document.querySelector('#call').textContent!=='Tu saque')
  await capture('partido')
  await click('#pauseButton')
  await capture('pausa')
  await click('#leave')
  assert.equal(await page.locator('#match').isVisible(),false)
  // [F-DAR-01] [F-DAR-02] [F-DAR-03] Darío se acerca, habla y acepta un pase.
  await page.waitForFunction(()=>window.castefa.state().dario.mode==='charla',null,{timeout:15000})
  await page.locator('#bubble').waitFor({state:'visible',timeout:15000})
  await page.locator('#pass').waitFor({state:'visible',timeout:15000})
  await capture('dario')
  // [F-DAR-06] La frase que dice trae su audio grabado y la página lo tiene.
  assert.ok(await page.evaluate(async()=>{
    const clip=window.castefa.state().dario.clip,el=document.getElementById('offline-media')
    if(!clip)return false
    return el?Boolean(JSON.parse(el.textContent)[clip]):(await fetch('./media/'+clip)).ok
  }),'audio de la frase de Darío')
  if(mobile)await page.tap('#pass')
  else await key('q')
  await page.waitForFunction(()=>window.castefa.state().dario.topic==='buena',null,{timeout:15000})
  await capture('dario-pase')
  // [F-BAT-01] [F-DAR-05] El bate tumba a Darío, que protesta y se levanta.
  await page.waitForFunction(()=>window.castefa.state().dario.mode==='charla'&&!window.castefa.state().dario.down)
  for(let i=0;i<6&&!(await state()).dario.hits;i++){
    if(mobile)await page.tap('#bat')
    else await key('f')
    if(!i)await page.waitForFunction(()=>window.castefa.state().bat.swing>0&&window.castefa.state().bat.swing<.36).then(()=>capture('bate-golpe'))
    await page.waitForFunction(()=>window.castefa.state().bat.swing===0)
  }
  assert.ok((await state()).dario.hits>0,'el bate alcanza a Darío')
  await page.waitForFunction(()=>window.castefa.state().dario.topic==='golpe')
  await capture('bate')
  await page.waitForFunction(()=>!window.castefa.state().dario.down,null,{timeout:15000})
  // [F-DAR-07] Del cuarto batazo en adelante pierde un brazo, que se queda en la arena.
  for(let i=0;i<40&&!(await state()).dario.lost;i++){
    if(mobile)await page.tap('#bat')
    else await key('f')
    await page.waitForFunction(()=>window.castefa.state().bat.swing===0)
    await page.waitForTimeout(250)
  }
  assert.ok((await state()).dario.hits>3&&(await state()).dario.lost===1,'al cuarto batazo pierde un brazo')
  await page.waitForFunction(()=>window.castefa.state().dario.topic==='brazo',null,{timeout:15000})
  await capture('dario-brazo')
  await page.waitForFunction(()=>!window.castefa.state().dario.down,null,{timeout:15000})
  // [F-SAW-01] La motosierra le arranca a Darío el otro brazo de un tajo.
  for(let i=0;i<12&&(await state()).dario.lost<2;i++){
    if(mobile)await page.tap('#saw')
    else await key('g')
    if(!i)await page.waitForFunction(()=>window.castefa.state().bat.tool==='saw'&&window.castefa.state().bat.swing>0&&window.castefa.state().bat.swing<.5).then(()=>capture('motosierra-golpe'))
    await page.waitForFunction(()=>window.castefa.state().bat.swing===0)
    await page.waitForTimeout(250)
  }
  assert.equal((await state()).dario.lost,2,'la motosierra le arranca el otro brazo')
  assert.equal((await state()).bat.held,'saw')
  await capture('motosierra')
  await page.waitForFunction(()=>!window.castefa.state().dario.down,null,{timeout:15000})
  if(mobile){
    await page.setViewportSize({width:844,height:390})
    await capture('horizontal')
    await click('#minimap')
    await capture('mapa-horizontal')
    await go(2)
    await capture('coche-horizontal')
  }else{
    for(const [i,name] of [[1,'pendulo'],[3,'plaza'],[4,'castell'],[2,'coche']]){
      await key('m')
      await go(i)
      await capture(name)
      // [F-REN-01] Presupuesto de render en cada destino.
      const {render}=await state()
      assert.ok(render.calls<1500&&render.triangles<3e6,name+': '+JSON.stringify(render))
      if(name==='pendulo'){
        // [F-FIS-05] El edificio y la tarima de El Péndulo no se atraviesan.
        await hold(['w'],3500)
        const at=await state()
        assert.ok(at.player.z>12.2,'detenido ante la tarima: z='+at.player.z.toFixed(2))
        await capture('pendulo-tarima')
      }
    }
    await page.keyboard.down('w')
    await page.waitForFunction(()=>Number(document.querySelector('#kph').textContent)>8)
    await page.keyboard.up('w')
    // [F-COC-02] Frenar con Espacio detiene el coche.
    await page.keyboard.down('Space')
    await page.waitForFunction(()=>window.castefa.state().car.v===0,null,{timeout:6000})
    await page.keyboard.up('Space')
    await key('e')
    await page.locator('#speed').waitFor({state:'hidden'})
    await key('h')
    assert.equal(await page.locator('#hud').isVisible(),false)
    await key('h')
    await key('Escape')
    await click('#reset')
    await page.locator('#beacon').waitFor({state:'visible'})
    await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    await page.locator('#use',{hasText:'Jugar a vóley'}).waitFor({state:'visible', timeout:65000})
    await page.keyboard.up('w')
    await page.keyboard.up('Shift')
    await capture('llegada')
    await key('e')
    assert.equal(await page.locator('#match').isVisible(),true)
    // [F-TRA-01] [F-TRA-02] El tractor de la playa: subir, cargar arena con la pala y vaciarla.
    await key('Escape')
    await key('m')
    await go(5)
    assert.equal((await state()).mode,'tractor')
    await capture('tractor')
    await hold(['w'],3000)
    const dug=(await state()).tractor
    assert.ok(dug.load>.5&&dug.v>2,'carga arena: '+JSON.stringify(dug))
    await key('f')
    await page.waitForFunction(()=>window.castefa.state().tractor.height===1,null,{timeout:6000})
    await capture('tractor-pala')
    await key('g')
    await page.waitForFunction(()=>window.castefa.state().tractor.piles>0,null,{timeout:4000})
    assert.equal((await state()).tractor.load,0)
    await page.waitForTimeout(900)
    await capture('tractor-monton')
    await key('e')
    assert.equal((await state()).mode,'walk')
    // [F-MUN-11] [F-HUD-05] La tarde puede empezar a otra hora con ?hora=HH:MM.
    await page.goto(target+'?hora=19:50&escena=espera')
    await page.locator('#loading').waitFor({state:'hidden',timeout:30000})
    assert.equal(await page.locator('#clock').textContent(),'19:50')
    await capture('atardecer')
  }
  // [F-DAR-08] Escena «chica»: Darío pelotea con ella, se luce al vernos y viene a susurrarnos.
  await page.goto(target+'?escena=chica')
  await page.locator('#loading').waitFor({state:'hidden',timeout:30000})
  assert.equal((await state()).dario.scene,'chica')
  await click('#minimap')
  await go(0)
  await page.waitForFunction(()=>window.castefa.state().dario.mode==='lucirse',null,{timeout:15000})
  await page.waitForFunction(()=>window.castefa.state().dario.touches>=2&&window.castefa.state().dario.topic==='lucirse',null,{timeout:20000})
  await capture('dario-chica')
  await page.waitForFunction(()=>window.castefa.state().dario.whisper&&window.castefa.state().dario.girl==='sentada',null,{timeout:45000})
  await page.locator('#bubble.whisper').waitFor({state:'visible',timeout:10000})
  await capture('dario-susurro')
  assert.deepEqual(errors,[])
  console.log('OK',dir)
} finally { await browser.close() }
