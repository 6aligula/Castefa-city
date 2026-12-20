/**
 * Entrada del jugador: teclado, arrastre para mirar, rueda, joystick táctil
 * y botón de acción. No conoce el juego; avisa con callbacks.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Los
 * controles están en README.md › Controles y se comprueban en
 * scripts/smoke.mjs (F-PER-01, F-TAC-01).
 */

const PREVENT = ['Space', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight']

/**
 * @param {object} o
 * @param {HTMLElement} o.canvas superficie para mirar y hacer zoom
 * @param {HTMLElement} o.stick joystick táctil (su primer hijo es el pomo)
 * @param {HTMLElement} o.tap botón táctil de acción
 * @param {(code:string)=>boolean} o.onKey se llama en cada pulsación nueva;
 *   devuelve true si la consume (no se registra como tecla mantenida)
 * @param {(dx:number, dy:number)=>void} o.onLook arrastre en píxeles
 * @param {(dy:number)=>void} o.onZoom rueda
 * @param {()=>void} o.onDoubleTap doble clic o doble toque
 * @param {()=>void} o.onHidden la pestaña deja de estar visible
 * @returns {{keys:Set<string>, stick:{x:number,z:number}, readonly dragging:boolean,
 *   takePulse:()=>boolean, reset:()=>void, release:()=>void, axes:()=>{x:number,z:number}}}
 */
export function createInput({canvas, stick: pad, tap, onKey, onLook, onZoom, onDoubleTap, onHidden}) {
  const keys = new Set(), stick = {x: 0, z: 0}
  let pulse = false, drag = null, thumb = null
  const knob = pad.firstElementChild

  function reset() {
    keys.clear()
    pulse = false
    drag = null
    thumb = null
    stick.x = stick.z = 0
    knob.style.transform = ''
  }

  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    if (PREVENT.includes(e.code)) e.preventDefault()
    if (e.repeat || onKey(e.code)) return
    keys.add(e.code)
    if (e.code === 'Space') pulse = true
  })
  window.addEventListener('keyup', e => keys.delete(e.code))
  window.addEventListener('blur', () => { keys.clear(); pulse = false; drag = null })
  document.addEventListener('visibilitychange', () => { if (document.hidden) onHidden() })

  canvas.oncontextmenu = e => e.preventDefault()
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId)
    drag = {id: e.pointerId, x: e.clientX, y: e.clientY}
  }
  canvas.onpointermove = e => {
    if (!drag || drag.id !== e.pointerId) return
    onLook(e.clientX - drag.x, e.clientY - drag.y)
    drag.x = e.clientX
    drag.y = e.clientY
  }
  canvas.onpointerup = canvas.onpointercancel = () => drag = null
  canvas.ondblclick = () => onDoubleTap()
  canvas.onwheel = e => onZoom(e.deltaY)

  pad.onpointerdown = e => {
    thumb = e.pointerId
    pad.setPointerCapture(thumb)
    pad.onpointermove(e)
  }
  pad.onpointermove = e => {
    if (e.pointerId !== thumb) return
    const box = pad.getBoundingClientRect()
    const dx = e.clientX - box.x - box.width / 2, dz = e.clientY - box.y - box.height / 2
    const r = Math.max(box.width * .35, Math.hypot(dx, dz))
    stick.x = dx / r
    stick.z = dz / r
    knob.style.transform = 'translate(' + stick.x * 28 + 'px,' + stick.z * 28 + 'px)'
  }
  pad.onpointerup = pad.onpointercancel = () => {
    thumb = null
    stick.x = stick.z = 0
    knob.style.transform = ''
  }
  tap.onpointerdown = e => { pulse = true; keys.add('Space'); tap.setPointerCapture(e.pointerId) }
  tap.onpointerup = tap.onpointercancel = () => keys.delete('Space')

  const down = (a, b) => Number(keys.has(a) || keys.has(b))
  return {
    keys,
    stick,
    get dragging() { return !!drag },
    /** Devuelve si hubo pulsación de acción desde la última llamada y la consume. */
    takePulse() { const p = pulse; pulse = false; return p },
    reset,
    /** Suelta las teclas y la acción pendiente, sin tocar el joystick. */
    release() { keys.clear(); pulse = false },
    /** Ejes de movimiento combinando teclado y joystick: x derecha, z atrás. */
    axes: () => ({
      x: down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft') + stick.x,
      z: down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp') + stick.z,
    }),
  }
}
