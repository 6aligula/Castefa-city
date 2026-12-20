import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { strict as assert } from 'node:assert'

const offline = pathToFileURL(resolve('Castefa-City.html')).href
const target = process.env.DEMO_URL || offline
const mobile = process.argv.includes('--mobile')
const dir = 'test-results/' + (mobile ? 'mobile' : 'desktop')
await mkdir(dir,{recursive:true})
const browser = await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH,
  args:['--enable-unsafe-swiftshader']
})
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
  await page.goto(target)
  await page.locator('#loading').waitFor({state:'hidden',timeout:30000})
  await capture('playa')
  assert.equal(await page.locator('#beacon').isVisible(),true)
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
    }
    await page.keyboard.down('w')
    await page.waitForFunction(()=>Number(document.querySelector('#kph').textContent)>8)
    await page.keyboard.up('w')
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
  }
  assert.deepEqual(errors,[])
  console.log('OK',dir)
} finally { await browser.close() }
