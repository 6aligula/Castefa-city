/**
 * Castefa City · punto de entrada y orquestador del juego.
 *
 * ╔══════════════════════════════════════════════════════════════════════╗
 * ║ AGENTE CODIFICADOR: LEE AGENTS.md ANTES DE CODIFICAR.                ║
 * ║ 1. Corre siempre `npm test` (tests unitarios).                       ║
 * ║ 2. Corre la prueba de funcionalidades en navegador:                  ║
 * ║    `npm run check` (compila, abre el juego y recorre                 ║
 * ║    docs/FUNCIONALIDADES.md). Mira las capturas de test-results/.     ║
 * ║ 3. Antes de cambiar una calle, edificio o lugar real, consulta el    ║
 * ║    Catastro, la web oficial del Ayuntamiento y Google Maps / Street  ║
 * ║    View, y deja la fuente y la fecha en un comentario.               ║
 * ║ 4. Si añades una funcionalidad, añádela a docs/FUNCIONALIDADES.md    ║
 * ║    con su test o paso de la prueba en navegador.                     ║
 * ╚══════════════════════════════════════════════════════════════════════╝
 *
 * Este archivo solo conecta sistemas: carga datos, construye el mundo,
 * lee la entrada, llama a la física (physics.js) y a la cámara (camera.js),
 * actualiza la interfaz y pinta. La lógica nueva va en su propio módulo.
 * Mapa de módulos: AGENTS.md › Arquitectura.
 */
import './style.css'
import * as T from 'three'
import {createPerson,createCar,createTractor,setContactShadows} from './actors.js'
import {createCoast} from './coast.js'
import {buildBeach} from './beach.js'
import {buildCity} from './city.js'
import {addLandmarks} from './landmarks.js'
import {createVolley} from './volley.js'
import {makeTracks} from './tracks.js'
import {populate} from './life.js'
import {createClub,clubMusic} from './club.js'
import {createCabezon} from './cabezon.js'
import {createHealth} from './health.js'
import {createBlood} from './blood.js'
import {createDario} from './dario.js'
import {createBat} from './bat.js'
import {createLoader,tractorBody} from './tractor.js'
import {createSpeech} from './speech.js'
import {createSound} from './sound.js'
import {createRadar} from './radar.js'
import {Solids, parseGeo, dist, shore, walkZ, waterDepth, WADE, bounds, spawn, courts, nearestCourt, parkCar, parkTractor, segmentDistance, roadWidth} from './geography.js'
import {clamp} from './shapes.js'
import {tumble,TUMBLE,createWalker,resetWalker,stepWalker,createCarState,stepCar,SURFACES,carGap,carsTouch,TRACTOR} from './physics.js'
import {createFollowCamera} from './camera.js'
import {createWake} from './wake.js'
import {createInput} from './input.js'
import {loadMedia} from './media.js'
import {createPost} from './post.js'
import {useMedia} from './surfaces.js'
import {initFoliage} from './foliage.js'

const $=s=>document.getElementById(s)
const lerpAngle=(x,y,k)=>x+Math.atan2(Math.sin(y-x),Math.cos(y-x))*k
const pad=n=>String(n).padStart(2,'0')
const offline = $('offline-geo') ? JSON.parse($('offline-geo').textContent) : null
const getData=async file=>{
  if(offline)return offline[file]
  const r=await fetch('./geo/'+file+'.json')
  if(!r.ok)throw Error('Falta el archivo de cartografía '+file)
  return r.json()
}
const setText=(el,value)=>{if(el.textContent!==String(value))el.textContent=value}

async function start(){
  const [data,levels,media]=await Promise.all([getData('castelldefels'),getData('levels'),loadMedia(),document.fonts.load('800 64px Barlow')])
  // Photo textures must be registered before any material is built.
  useMedia(media)
  initFoliage(media.sprites)
  const geo=parseGeo(data),solids=new Solids()
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(54,1,.12,2100)
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
  // Mapeo de tonos neutro: conserva los colores de la paleta y evita que el
  // sol de tarde queme la arena y las fachadas claras.
  renderer.toneMapping=T.NeutralToneMapping
  renderer.toneMappingExposure=1.08
  // Count draw calls for the whole frame (post-processing renders several passes).
  renderer.info.autoReset=false
  const canvas=renderer.domElement
  $('view').append(canvas)
  const resize=()=>{
    camera.aspect=innerWidth/innerHeight
    camera.fov=camera.aspect<.95?66:54
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.6,Math.sqrt(2950000/(innerWidth*innerHeight))))
    renderer.setSize(innerWidth,innerHeight)
    post?.setSize(innerWidth,innerHeight)
  }
  let post=null
  window.addEventListener('resize',resize)
  resize()
  // Ambient occlusion and bloom on desktop; touch devices draw directly.
  post=createPost(renderer,scene,camera,{enabled:!matchMedia('(pointer:coarse)').matches&&!/[?&]post=0/.test(location.search)})
  setContactShadows(!post.enabled)

  const coast=createCoast(scene,renderer,media.sky)
  const beach=buildBeach(scene,solids)
  const city=buildCity(scene,geo,levels,solids)
  addLandmarks(scene,solids)
  const life=populate(scene,geo,solids),club=createClub(scene,solids),cabezon=createCabezon(scene,solids),tracks=makeTracks(scene),wake=createWake(scene)
  // ?escena=espera|chica fija la escena de Darío (útil para probar); si no, cada llegada, a suertes.
  const forced=new URLSearchParams(location.search).get('escena')
  const dario=createDario(scene,solids,{pickScene:()=>['espera','chica'].includes(forced)?forced:Math.random()<.5?'chica':'espera'}),speech=createSpeech($('bubble'),camera)
  const matches=courts.map((court,i)=>createVolley(scene,{...court,training:i===0}))
  let selected=courts[0],volley=matches[0],game=volley.getState()
  const player=createPerson(0), car=createCar(0)
  car.position.set(parkCar.x,.035,parkCar.z)
  car.rotation.y=parkCar.yaw
  // Tractor con pala en la playa, entre El Péndulo y la orilla.
  const tractor=createTractor()
  tractor.position.set(parkTractor.x,.03,parkTractor.z)
  tractor.rotation.y=parkTractor.yaw
  scene.add(player,car,tractor)
  // El jugador sangra y pierde los brazos con los puñetazos de la banda (health.js); primero el derecho, el del bate se queda.
  const playerBlood=createBlood(scene,player,{order:[1,-1]}),health=createHealth(playerBlood)
  const sound=createSound(),radar=createRadar(geo,travel)
  const bat=createBat(player,{people:[...life.people,...club.people],solids,sound:sound.play,special:dario,scene})
  const loader=createLoader(tractor,{scene,people:life.people,sound:sound.play,knock:bat.knock,isDown:bat.isDown,special:dario})
  // ?hora=19:45 empieza la tarde a esa hora (17:30-20:00): útil para probar la luz.
  const hour=/^(\d{1,2}):(\d{2})$/.exec(new URLSearchParams(location.search).get('hora')||'')
  let time=hour?clamp((hour[1]*60+ +hour[2]-1050)*11,0,1649):0,mode='walk',overlay='',hidden=false,soundOn=true,noticeTimer
  const walker=createWalker(player.position),carState=createCarState(car.position,parkCar.yaw),tractorState=createCarState(tractor.position,parkTractor.yaw)
  const view=createFollowCamera(camera,solids)
  let yaw=0,pitch=.19,zoom=1,lookTimeout=0,lastEvent=0,landed=0
  let pace=0,nearestStreet=0,hinted=false,orbiting=false,dying=0,death=null
  const mobile=()=>window.matchMedia('(pointer:coarse)').matches
  // driving: en un vehículo (descapotable o tractor); vehicle: en cuál.
  const driving=()=>mode==='car'||mode==='tractor'
  const vehicle=()=>mode==='tractor'?tractor:car
  const vehicleState=()=>mode==='tractor'?tractorState:carState
  const focus=()=>driving()?vehicle().position:player.position
  const target=new T.Vector3(),eye=new T.Vector3()
  function note(text,ms=1750){
    $('notice').hidden=false
    $('notice').textContent=text
    clearTimeout(noticeTimer)
    noticeTimer=setTimeout(()=>$('notice').hidden=true,ms)
  }
  /** Segundos tirado en el suelo antes de reaparecer. */
  const DEAD_TIME=5
  const keyHints={
    walk:[['Moverse','W A S D'],['Correr','Shift'],['Saltar','Espacio'],['Bate','F'],['Motosierra','G'],['Punzón','H'],['Cámara','mouse']],
    car:[['Conducir','W A S D'],['Freno','Espacio'],['Bajar','E'],['Cámara','mouse']],
    tractor:[['Conducir','W A S D'],['Freno','Espacio'],['Pala','F'],['Vaciar','G'],['Bajar','E']],
    volley:[['Moverse','W A S D'],['Golpear','Espacio'],['Salir','Esc']]
  }
  function changeMode(value){
    mode=value
    $('use').hidden=$('pass').hidden=$('beacon').hidden=true
    input.release();pace=0
    resetWalker(walker);carState.v=carState.steer=0;carState.yaw=car.rotation.y
    tractorState.v=tractorState.steer=0;tractorState.yaw=tractor.rotation.y
    loader.releaseAll()
    view.snap()
    car.userData.driver.visible=mode==='car'
    tractor.userData.driver.visible=mode==='tractor'
    if(driving())setText($('kph'),0)
    player.visible=!driving()
    $('match').hidden=!game.active;$('nav').hidden=game.active
    $('speed').hidden=!driving()
    $('atlas').hidden=game.active
    $('leave').hidden=!game.active
    $('photo').hidden=game.active
    $('bat').hidden=$('saw').hidden=value!=='walk'&&value!=='tractor'
    $('awl').hidden=value!=='walk'
    // En el tractor, los mismos botones mueven la pala.
    setText($('bat'),value==='tractor'?'Pala':'Bate')
    setText($('saw'),value==='tractor'?'Vaciar':'Motosierra')
    $('keys').innerHTML=keyHints[mode].map(([label,keys])=>'<div>'+label+'<small>'+keys.split(' ').map(key=>'<kbd>'+(key==='mouse'?'<svg><use href="#mouse"/></svg>':key)+'</kbd>').join('')+'</small></div>').join('')
    $('tap').textContent=game.active?'Golpear':driving()?'Freno':'Saltar'
    $('guide').textContent=game.active?'Muévete al círculo y golpea al llegar el balón. Si esperas hasta el último momento, rematas. Gana quien llegue a cinco puntos.':mobile()?'Arrastra la pantalla para mirar a tu alrededor. Usa el joystick para moverte. Toca el minimapa para viajar.':'Arrastra para mirar y usa la rueda para acercar la cámara. Pulsa E junto al coche o la pista. M abre el mapa y permite viajar. H oculta la interfaz.'
  }
  function showOverlay(name){
    overlay=name
    input.reset()
    $('menu').hidden=name!=='pause'
    $('mapScreen').hidden=name!=='map'
    $('hud').hidden=!!name||hidden
    $('notice').hidden=true
    if(name)speech.hush()
    if(name==='map')radar.open(focus(),yaw,car.position,mode==='car',tractor.position)
    sound.update(0,{time,speed:0,beach:0,driving:driving(),paused:!!name})
  }
  function travel(dest){
    if(game.active){
      volley.stop()
      volley=matches[0]
      game=volley.getState()
    }
    hidden=false
    changeMode(dest.car?'car':dest.tractor?'tractor':'walk')
    yaw=dest.car?car.rotation.y:dest.tractor?tractor.rotation.y:dest.yaw
    pitch=dest.pitch ?? (dest.car ? .26 : .155);zoom=1
    player.position.set(dest.x,.04,dest.z)
    player.rotation.y=yaw
    showOverlay('')
    nearestStreet=0
    lookTimeout=0
    if(dest.car||dest.tractor)sound.play('enter')
  }
  function leaveMatch(){
    travel({x:selected.x+9.4,z:selected.z,yaw:-Math.PI/2})
  }
  function use(){
    if(overlay||game.active)return
    if(driving()){
      const v=vehicle()
      for(const d of [1.73,-1.73,2.4,-2.4,3.8,-3.8]){
        const x=v.position.x+Math.cos(v.rotation.y)*d,z=v.position.z-Math.sin(v.rotation.y)*d
        if(!solids.blocked(x,z,.35)){travel({x,z,yaw:v.rotation.y});return}
      }
      note('Busca un poco más de espacio para bajar')
    }else if(dist(player.position,car.position)<4.4){
      travel({x:car.position.x,z:car.position.z,car:true})
    }else if(dist(player.position,tractor.position)<4.4){
      travel({x:tractor.position.x,z:tractor.position.z,tractor:true})
    }else if(dist(player.position,nearestCourt(player.position))<12.8){
      selected=nearestCourt(player.position)
      volley=matches[courts.indexOf(selected)]
      game=volley.getState()
      lastEvent=game.event
      hidden=false;volley.start();changeMode('volley');showOverlay('')
      volley.update(0,{x:0,z:0,hit:false},camera,player)
      sound.play('click')
    }else note('Acércate a la pista, al coche o al tractor')
  }
  function pass(){if(!overlay&&dario.pass())sound.play('hit')}
  function hitBat(tool='bat'){
    if(overlay||dying)return
    if(mode==='walk')bat.swing(tool)
    // En el tractor: F sube o baja la pala y G la vacía.
    else if(mode==='tractor'&&tool!=='awl')tool==='bat'?loader.toggle():loader.dump()
  }
  function toggleMap(){if(!game.active)showOverlay(overlay==='map'?'':'map')}
  function setAudio(on){
    soundOn=on
    sound.enable(soundOn)
    speech.enable(soundOn)
    $('audio').querySelector('use').setAttribute('href',soundOn?'#sound':'#mute')
    $('audio').setAttribute('aria-label',soundOn?'Silenciar':'Activar sonido')
  }
  function toggleAudio(){setAudio(!soundOn)}
  // El sonido está activado por defecto, pero el navegador no deja sonar nada
  // hasta el primer gesto: se arranca con el primer toque, clic o tecla.
  $('audio').querySelector('use').setAttribute('href','#sound')
  $('audio').setAttribute('aria-label','Silenciar')
  const unlock=()=>{
    for(const t of ['pointerdown','keydown','touchend'])removeEventListener(t,unlock,true)
    if(soundOn)setAudio(true)
  }
  for(const t of ['pointerdown','keydown','touchend'])addEventListener(t,unlock,true)
  function photo(){
    if(game.active)return
    hidden=!hidden;showOverlay('')
    if(hidden)note(mobile()?'Toca dos veces para volver':'Pulsa H para volver')
  }
  function escape(){
    if(overlay)showOverlay('')
    else if(hidden)photo()
    else if(game.active)leaveMatch()
    else showOverlay('pause')
  }
  $('openMap').onclick=$('minimap').onclick=$('atlas').onclick=toggleMap
  $('closeMap').onclick=$('resume').onclick=()=>showOverlay('')
  $('audio').onclick=toggleAudio
  $('pauseButton').onclick=()=>showOverlay('pause')
  $('reset').onclick=()=>travel(spawn)
  $('leave').onclick=leaveMatch
  $('use').onclick=use
  $('pass').onclick=()=>pass()
  $('bat').onpointerdown=()=>hitBat('bat')
  $('saw').onpointerdown=()=>hitBat('saw')
  $('awl').onpointerdown=()=>hitBat('awl')
  $('photo').onclick=photo
  const input=createInput({
    canvas,stick:$('stick'),tap:$('tap'),
    onKey:code=>{
      if(code==='Escape'){escape();return true}
      if(code==='KeyM'){toggleMap();return true}
      if(overlay)return true
      if(code==='KeyV')toggleAudio()
      if(code==='KeyE')use()
      if(code==='KeyQ')pass()
      if(code==='KeyF')hitBat('bat')
      if(code==='KeyG')hitBat('saw')
      if(code==='KeyH')hitBat('awl')
      if(code==='KeyH')photo()
      return false
    },
    onLook:(dx,dy)=>{
      if(overlay||game.active)return
      yaw-=dx*.006
      pitch=clamp(pitch+dy*.004,-.18,.97)
      lookTimeout=1.35
    },
    onZoom:dy=>zoom=clamp(zoom+dy*.001,.65,1.7),
    onDoubleTap:()=>{if(hidden)photo()},
    onHidden:()=>{if(!overlay)showOverlay('pause')}
  })

  function allowed(x,z,r,y=0){
    if(x<bounds.west||x>bounds.east||z<bounds.north)return false
    // El descapotable no baja del paseo; el tractor solo va por la arena y la orilla.
    if(mode==='tractor'){if(z<walkZ(x)+2.5||z>shore(x)+3.5)return false}
    else if(z>shore(x)+(driving()?.4:WADE)||driving()&&z>walkZ(x)-2.5)return false
    return !solids.blocked(x,z,r,y)
  }
  function canWalk(x,z){
    if(!allowed(x,z,.28,walker.lift))return false
    const dx=x-car.position.x,dz=z-car.position.z,a=car.rotation.y
    if(Math.abs(Math.cos(a)*dx-Math.sin(a)*dz)<=1.18&&Math.abs(Math.sin(a)*dx+Math.cos(a)*dz)<=2.38)return false
    const b=tractor.rotation.y,tx=x-tractor.position.x,tz=z-tractor.position.z
    return tractorBody(loader.state.height).every(({u,r})=>Math.hypot(tx-u*Math.sin(b),tz-u*Math.cos(b))>r+.2)
  }
  /** Peatón: convierte la entrada relativa a la cámara en dirección del mundo y simula (physics.js). */
  function walk(dt,x,z,pulse){
    const len=Math.hypot(x,z)
    const run=input.keys.has('ShiftLeft')||input.keys.has('ShiftRight')||Math.hypot(input.stick.x,input.stick.z)>.92
    let wx=-z*Math.sin(yaw)-x*Math.cos(yaw),wz=-z*Math.cos(yaw)+x*Math.sin(yaw)
    if(len>1){wx/=len;wz/=len}
    const heading=player.rotation.y
    const wet=waterDepth(player.position.x,player.position.z)
    const ev=stepWalker(walker,{x:wx,z:wz,run,jump:pulse&&wet<.35},dt,{
      canMove:canWalk,
      surface:(x,z)=>waterDepth(x,z)>.05?SURFACES.water:z>walkZ(x)+2.5?SURFACES.sand:SURFACES.paved
    })
    if(ev.jumped)sound.play('jump')
    if(len>.05||ev.speed>.3)player.rotation.y=lerpAngle(player.rotation.y,ev.speed>.3?walker.heading:Math.atan2(wx,wz),1-Math.exp(-15*dt))
    const turn=Math.atan2(Math.sin(player.rotation.y-heading),Math.cos(player.rotation.y-heading))/Math.max(dt,1e-4)
    pace=ev.speed
    const p=player.position
    // In the sea the body sinks with the depth, up to the waist.
    p.y=walker.lift+(p.z>walkZ(p.x)+2.5?.012:.036)-waterDepth(p.x,p.z)
    player.userData.animate(time,pace,bat.state.swing?bat.state.tool:walker.lift?'jump':dario.state.throwing?'hit':pace>5?'run':pace>.05?'walk':'idle',{accel:ev.accel,turn,landed:ev.landed,swing:bat.state.progress,low:bat.state.low})
  }
  /** Velocidad mínima para atropellar a alguien, m/s; más despacio, la persona para el coche. */
  const RUN_OVER=2
  /** Coche: modelo de bicicleta con motor, frenos y resistencias (physics.js). */
  function drive(dt,x,z){
    const brake=input.keys.has('Space')
    const others=life.cars(),hit=new Set()
    const standing=[...life.people,dario.person].filter(g=>g.visible&&!bat.isDown(g)&&g.rotation.x>-1)
    const ev=stepCar(carState,{throttle:-z,steer:-x,brake},dt,(nx,nz,a)=>{
      const dx=Math.sin(a),dz=Math.cos(a)
      if(![-1.17,0,1.17].every(u=>allowed(nx+u*dx,nz+u*dz,.93)))return false
      // Tráfico: choca, salvo para salir si ya estaban encima (al aparecer uno).
      const me={x:nx,z:nz,yaw:a},now={x:car.position.x,z:car.position.z,yaw:carState.yaw}
      for(const o of others){
        const it={x:o.position.x,z:o.position.z,yaw:o.rotation.y}
        if(carsTouch(me,it)&&!carsTouch(now,it))return false
      }
      for(const g of standing){
        if(hit.has(g)||carGap(nx,nz,a,g.position.x,g.position.z)>.3)continue
        if(Math.abs(carState.v)<RUN_OVER)return false
        hit.add(g)
      }
      return true
    })
    car.rotation.y=carState.yaw
    for(const g of hit){
      if(g===dario.person?!dario.strike(car.position,'bat'):(bat.knock(g,car.position),false))continue
      carState.v*=.8
      sound.play('bat')
    }
    if(ev.impact>4)sound.play('click')
    if(!input.dragging&&lookTimeout<=0)yaw=lerpAngle(yaw,car.rotation.y,1-Math.exp(-dt*5.4))
    pace=Math.abs(carState.v)
    car.userData.animate(time,carState.v,carState.steer,ev)
    setText($('kph'),Math.round(pace*3.6))
  }
  /** Tractor: el mismo modelo que el coche con los parámetros TRACTOR; la pala, tractor.js. */
  function plow(dt,x,z){
    const brake=input.keys.has('Space')
    const ev=stepCar(tractorState,{throttle:-z,steer:-x,brake},dt,(nx,nz,a)=>
      tractorBody(loader.state.height).every(({u,r,y})=>allowed(nx+u*Math.sin(a),nz+u*Math.cos(a),r,y)),TRACTOR)
    tractor.rotation.y=tractorState.yaw
    if(ev.impact>2)sound.play('click')
    if(!input.dragging&&lookTimeout<=0)yaw=lerpAngle(yaw,tractor.rotation.y,1-Math.exp(-dt*4))
    pace=Math.abs(tractorState.v)
    tractor.userData.animate(time,tractorState.v,tractorState.steer)
    setText($('kph'),Math.round(pace*3.6))
  }
  function follow(dt){
    const riding=driving()
    const r=view.update(dt,{pos:focus(),yaw,pitch,zoom,riding,lift:walker.lift})
    player.visible=!riding&&r>1.16
  }
  const markerPos=new T.Vector3()
  function hud(){
    const pos=focus()
    if(!soundOn&&!hinted&&dario.state.mode==='charla'){hinted=true;note('Activa el sonido para oír a Darío',4000)}
    speech.update(dario.state,dario.person,dist(pos,dario.person.position)>34)
    $('pass').hidden=!dario.state.canPass
    const m=Math.min(149,Math.floor(time/11))
    setText($('clock'),pad(17+Math.floor((30+m)/60))+':'+pad((30+m)%60))
    if(game.active){
      setText($('you'),game.score)
      setText($('rival'),game.opponent)
      setText($('call'),game.message+(game.finished?(mobile()?' · Toca para repetir':' · Espacio para repetir'):''))
      setText($('tap'),game.finished?'Repetir':game.phase==='serve'?'Sacar':'Golpear')
      $('use').hidden=$('beacon').hidden=true
      return
    }
    radar.update(pos,yaw,car.position,mode==='car')
    // Lo más cercano a pie: el coche, el tractor o una pista (que se ve desde más lejos).
    const court=nearestCourt(pos),dc=dist(pos,car.position),dtr=dist(pos,tractor.position),dv=dist(pos,court)
    const kind=dtr<dc&&dtr<dv?'tractor':dc<dv?'car':'court'
    const isCar=kind!=='court', d=kind==='tractor'?dtr:isCar?dc:dv
    const mark=kind==='tractor'?tractor.position:isCar?car.position:court
    const close=isCar?d<4.4:d<12.8
    $('use').hidden=!(driving()?mobile():close)
    setText($('use').lastElementChild,driving()?'Bajar':kind==='tractor'?'Subir al tractor':isCar?'Conducir':'Jugar a vóley')
    markerPos.set(mark.x,(kind==='tractor'?3.1:isCar?1.78:2.86)+.09*Math.sin(time*2.7),mark.z).project(camera)
    const onScreen=markerPos.z<1&&markerPos.z>0&&Math.abs(markerPos.x)<.86&&markerPos.y<.6
    $('beacon').hidden=driving()||!onScreen||d>66||close
    if(!$('beacon').hidden){
      $('beacon').style.transform='translate('+((.5+.5*markerPos.x)*innerWidth)+'px,'+((.5-.5*markerPos.y)*innerHeight)+'px) translate(-50%,-100%)'
      setText($('targetName'),kind==='tractor'?'Tractor':isCar?'Descapotable':'Vóley playa')
      setText($('distance'),Math.round(d)+' m')
      $('beacon').querySelector('use').setAttribute('href',isCar?'#car':'#ball')
    }
    if(time>=nearestStreet){
      nearestStreet=time+.35
      const {x,z}=pos
      let place=x<-490?'Platja de Baixador':x>555?'Platja de la Pineda':'Platja de Lluminetes'
      if(z<walkZ(x)+2.8){
        place=z<-1100?'El Castell':z<-816?'Centre':z<-310?'Castelldefels':'Lluminetes'
        let best=16
        for(const r of geo.roads){
          if(!r.name||Math.abs(r.x-x)>r.w*.5+16||Math.abs(r.z-z)>r.d*.5+16)continue
          for(let i=1;i<r.p.length;i++){
            const ds=segmentDistance(x,z,r.p[i-1],r.p[i])-roadWidth(r.type)*.3
            if(ds<best){best=ds;place=r.name}
          }
        }
        if(Math.hypot(x-323,z+1187)<46)place='Castell de Castelldefels'
        if(Math.hypot(x-268,z+951)<19)place="Plaça de l’Església"
        
      }
      if(Math.hypot(x+4,z-10)<11)place='El Péndulo'
      setText($('zone'),place)
    }
  }
  function update(dt){
    time+=dt;lookTimeout-=dt
    const {x,z}=input.axes(),pulse=input.takePulse()
    if(volley!==matches[0])matches[0].update(dt)
    volley.update(dt,{x,z,hit:pulse,jump:pulse},camera,player)
    // El Cabezón: arrastra al jugador a pie y, si lo pilla, lo pone en órbita.
    const grav=cabezon(dt,time,{player:player.position,walking:mode==='walk'&&!game.active&&!dying})
    if(grav.orbit&&!orbiting){orbiting=true;sound.play('orbita');if(cabezon.state.captures===1)note('¡El Cabezón te ha atrapado en su órbita!',2600)}
    if(grav.release){
      orbiting=false
      Object.assign(walker,{vx:grav.release.vx,vz:grav.release.vz,vy:grav.release.vy,lift:grav.release.y,grounded:false})
    }
    if(game.active){
      player.userData.animate(time,game.speed,game.action)
      pace=game.speed
      if(game.event!==lastEvent){sound.play(game.sound);lastEvent=game.event}
    }else{
      if(mode==='car')drive(dt,x,z)
      else if(mode==='tractor')plow(dt,x,z)
      else if(dying){
        // Muerto: cae de espaldas, se queda tirado y reaparece en la playa.
        dying+=dt
        const pose=tumble(Math.min(dying,TUMBLE.lying))
        player.position.lerpVectors(death.from,death.rest,pose.slide)
        player.position.y+=pose.lift
        player.rotation.set(pose.tilt,death.yaw,0,'YXZ')
        player.userData.animate(time,0,pose.flying?'jump':'idle')
        pace=0
        if(dying>DEAD_TIME){
          dying=0;health.revive()
          player.rotation.set(0,0,0)
          travel(spawn)
        }
      }else if(grav.orbit){
        player.position.set(grav.orbit.x,grav.orbit.y,grav.orbit.z)
        walker.lift=grav.orbit.y;walker.vx=walker.vz=walker.vy=0
        player.rotation.y+=dt*5
        player.userData.animate(time,0,'jump')
        pace=0
      }else{
        walk(dt,x,z,pulse)
        if(grav.pull){
          const p=player.position,nx=p.x+grav.pull.vx*dt,nz=p.z+grav.pull.vz*dt
          if(canWalk(nx,p.z))p.x=nx
          if(canWalk(p.x,nz))p.z=nz
        }
      }
      follow(dt)
    }
    const pos=focus()
    coast(time,camera)
    city(pos.x,pos.z);beach(pos.x,pos.z)
    tracks(time,dt,player,pace,mode==='walk')
    wake(time,dt,player.position,mode==='walk'?waterDepth(player.position.x,player.position.z):0,pace)
    bat.restore();loader.restore()
    // El tráfico y los peatones paran ante el descapotable y ante el jugador a pie.
    // La banda de la discoteca: cada puñetazo empuja al jugador.
    for(const from of club(time,pos,{dt,player:driving()||dying?null:player.position,isDown:bat.isDown})){
      const a=Math.atan2(player.position.x-from.x,player.position.z-from.z)
      const got=health.hit(a)
      if(got==='muerto'){
        // Cae hacia atrás, lejos del que le ha dado el último golpe.
        const from=player.position.clone()
        let far=1.6
        while(far>0&&!canWalk(from.x+Math.sin(a)*far,from.z+Math.cos(a)*far))far-=.4
        death={from,rest:new T.Vector3(from.x+Math.sin(a)*Math.max(0,far),from.y,from.z+Math.cos(a)*Math.max(0,far)),yaw:a+Math.PI}
        dying=1e-4;resetWalker(walker)
        sound.play('muere')
        note('Te han matado los jubilados de la discoteca',3500)
        break
      }
      walker.vx+=Math.sin(a)*4.5;walker.vz+=Math.cos(a)*4.5
      sound.play(got==='brazo'?'tajo':'hit')
      if(got==='brazo')note(health.state.arms?'¡Te han arrancado un brazo!':'¡Sin brazos! Cinco golpes más y estás muerto',2600)
      else if(club.gang.punches===1)note('¡Los jubilados de la discoteca van a por ti!',2600)
    }
    playerBlood.update(dt)
    life(time,pos,game.active?selected:null,{car:{x:car.position.x,z:car.position.z,yaw:carState.yaw},walker:driving()?null:player.position})
    dario.update(dt,{time,player:player.position,yaw,driving:driving(),match:game,court:selected})
    loader.update(dt,time,mode==='tractor'?tractorState.v:0)
    bat.update(dt,time,canWalk)
    sound.update(dt,{time,speed:pace,beach:clamp((pos.z+40)/80,0,1),driving:driving(),paused:false,saw:bat.state.held==='saw'?(bat.state.swing>0?2:1):0,music:clubMusic(pos.x,pos.z)})
    if(!hidden)hud()
    renderer.info.reset()
    post.render()
  }
  // Lectura de estado para scripts/smoke.mjs (docs/FUNCIONALIDADES.md). Solo lectura.
  // camera: for test captures only (e.g. close-ups with a narrow fov).
  window.castefa={camera,scene,state:()=>({
    mode,overlay,speed:pace,lift:walker.lift,grounded:walker.grounded,
    player:{x:player.position.x,y:player.position.y,z:player.position.z},
    car:{x:car.position.x,z:car.position.z,v:carState.v,yaw:carState.yaw},
    tractor:{x:tractor.position.x,z:tractor.position.z,v:tractorState.v,yaw:tractorState.yaw,height:loader.state.height,load:loader.state.load,carried:loader.state.carried,piles:loader.state.piles,dumps:loader.state.dumps},
    match:{active:game.active,phase:game.phase,score:game.score,opponent:game.opponent},
    dario:{scene:dario.state.scene,whisper:dario.state.whisper,girl:dario.girl.state.mode,touches:dario.girl.state.touches,mode:dario.state.mode,topic:dario.state.topic,phrase:dario.state.phrase,clip:dario.state.clip,passes:dario.state.passes,hits:dario.state.hits,down:dario.state.down,lost:dario.state.lost,x:dario.person.position.x,z:dario.person.position.z},
    health:{...health.state,dying},
    bat:{swing:bat.state.swing,hits:bat.state.hits,tool:bat.state.tool,held:bat.state.held},
    render:{post:post.enabled,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,fps:Math.round(fps)}
  })}
  travel(spawn)
  update(.001)
  $('loading').hidden=true
  let last=performance.now(),fps=60
  renderer.setAnimationLoop(now=>{
    const dt=clamp((now-last)/1000,.0001,.075);last=now
    fps+=(1/Math.max(dt,1e-3)-fps)*.05
    if(!overlay)update(dt)
  })
}
start().catch(e=>{
  console.error(e)
  $('loading').querySelector('span').textContent='No se pudo iniciar. '+e.message
  $('progress').hidden=true
})
