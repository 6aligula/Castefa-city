/**
 * Vida del jugador frente a la banda de la discoteca (club.js): cada
 * puñetazo le hace sangrar; cada `ARM_EVERY` golpes pierde un brazo (primero
 * el derecho, para que el bate siga en la mano el máximo tiempo) y con
 * `DEATH` golpes se muere. Al revivir vuelve limpio y con los dos brazos.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Lógica pura
 * sobre la sangre de blood.js; la caída y el reaparecer los hace main.js.
 * Se prueba en test/health.test.js.
 */

/** Golpes por brazo perdido. */
export const ARM_EVERY=5
/** Golpes que lo matan: cinco más después de perder los dos brazos. */
export const DEATH=15

/**
 * @param {{hit:(yaw:number)=>void, sever:(yaw:number)=>number, reset:()=>void}} blood
 * @returns {{hit:(yaw:number)=>('golpe'|'brazo'|'muerto'|null), revive:()=>void,
 *   state:{hits:number, arms:number, dead:boolean}}}
 */
export function createHealth(blood){
  const state={hits:0,arms:2,dead:false}
  return {
    state,
    /** Un puñetazo desde la dirección `yaw`. Devuelve qué ha pasado (null si ya está muerto). */
    hit(yaw){
      if(state.dead)return null
      state.hits++
      blood.hit(yaw)
      if(state.hits>=DEATH){state.dead=true;return 'muerto'}
      if(state.hits%ARM_EVERY===0&&state.arms>0){blood.sever(yaw);state.arms--;return 'brazo'}
      return 'golpe'
    },
    revive(){
      state.hits=0;state.arms=2;state.dead=false
      blood.reset()
    }
  }
}
