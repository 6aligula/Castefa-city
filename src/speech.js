/**
 * Bocadillo de diálogo sobre un personaje y su voz.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Si el estado
 * trae `clip` (ruta en public/media), suena ese audio grabado. Si no, la voz es la
 * del propio dispositivo (Web Speech) y solo se usan voces locales: el juego no
 * hace peticiones externas. Si el dispositivo no trae voz argentina, accent()
 * reescribe la frase para que otra voz en español la diga con acento porteño. Sin voz local en español queda solo el texto.
 */
import * as T from 'three'
import {mediaUrl} from './media.js'

/** 10 ms de silencio: el primer toque desbloquea el audio en móviles. */
const SILENCE='data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA=='
const ACCENTS=['es-AR','es-UY','es-419','es-MX','es-US','es-ES']
const code=v=>v.lang.replace('_','-')
/** 0 voz de hombre natural, 1 voz de hombre sintética, 2 de mujer o sin identificar. */
const manly=v=>/\b(diego|jorge|juan|carlos|tom[aá]s|[aá]lvaro|pablo|ra[uú]l|male|hombre)\b/i.test(v.name||'')?0:/^(reed|eddy|rocko|grandpa)\b/i.test(v.name||'')?1:2
/** Mejor voz local en español: primero de hombre y, entre ellas, la de acento más cercano al argentino. */
export function pickVoice(voices){
  const rank=v=>{const i=ACCENTS.indexOf(code(v));return i<0?ACCENTS.length:i}
  return voices.filter(v=>v.localService&&/^es\b/i.test(code(v))).sort((a,b)=>manly(a)-manly(b)||rank(a)-rank(b))[0]||null
}
/** Si no hay voz de hombre, se baja el tono de la disponible. */
export const pitchFor=voice=>manly(voice)<2?.92:.58
/**
 * Acento rioplatense escrito para un sintetizador: sheísmo, seseo y, en voces
 * americanas, la s aspirada («viste» → «vijte»; en España la j raspa demasiado).
 * Solo se oye; el bocadillo no cambia.
 */
export function accent(text,lang='es-ES'){
  let t=text.toLowerCase()
  if(!/^es.ES/i.test(lang))t=t.replace(/s(?=[ptcqfmnlbdg])/g,'j')
  return t.replace(/ll|y(?=[aeiouáéíóú])/g,'sh').replace(/z|c(?=[eiéí])/g,'s')
}

/** @param {HTMLElement} el elemento del bocadillo, con un hijo `span` para el texto */
export function createSpeech(el,camera){
  const synth=globalThis.speechSynthesis,head=new T.Vector3(),text=el.querySelector('span'),label=el.querySelector('b')
  const player=typeof Audio==='undefined'?null:new Audio()
  let said=0,voiceOn=false
  synth?.getVoices() // el navegador las carga en segundo plano
  /** Audio grabado; si falla al cargar, la voz del dispositivo. */
  function play(clip,phrase){
    synth?.cancel()
    player.src=mediaUrl(clip)
    player.play().catch(e=>{if(e.name!=='AbortError')speak(phrase)}) // AbortError: lo cortó otra frase
  }
  function speak(phrase){
    const voice=voiceOn&&synth&&pickVoice(synth.getVoices())
    if(!voice)return
    synth.cancel()
    const u=new SpeechSynthesisUtterance(/^es.AR/i.test(voice.lang)?phrase:accent(phrase,voice.lang))
    u.voice=voice;u.lang=voice.lang;u.pitch=pitchFor(voice);u.rate=1.02
    synth.speak(u)
  }
  return {
    /** Se llama al pulsar el altavoz: los móviles exigen un toque antes de hablar. */
    enable(on){
      voiceOn=on
      player?.pause()
      if(on&&player){ // el toque desbloquea también el audio grabado
        player.muted=true
        player.src=SILENCE
        player.play().catch(()=>{}).finally(()=>{player.muted=false})
      }
      if(!synth)return
      synth.cancel()
      if(on)synth.speak(new SpeechSynthesisUtterance(''))
    },
    hush(){synth?.cancel();player?.pause()},
    /** Coloca el bocadillo sobre la cabeza, sin salirse de la pantalla. */
    update(state,person,far){
      if(state.said!==said){
        said=state.said
        text.textContent=state.phrase
        // Lo que dice por lo bajo, en cursiva y con su aviso.
        el.classList.toggle('whisper',!!state.whisper)
        if(label)label.textContent=state.whisper?'Darío, en voz baja':'Darío'
        if(!far&&voiceOn){
          if(state.clip&&player)play(state.clip,state.phrase)
          else speak(state.phrase)
        }
      }
      head.copy(person.position)
      head.y+=2.02
      head.project(camera)
      const show=state.left>0&&!far&&head.z<1&&Math.abs(head.x)<1.25
      el.hidden=!show
      if(!show)return
      const half=el.offsetWidth/2+10,wanted=(.5+.5*head.x)*innerWidth,x=Math.min(innerWidth-half,Math.max(half,wanted))
      const y=Math.min(innerHeight*.72,Math.max(el.offsetHeight+62,(.5-.5*head.y)*innerHeight))
      const lean=half-32
      el.style.setProperty('--tail',Math.min(lean,Math.max(-lean,wanted-x))+'px')
      el.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%)'
    }
  }
}
