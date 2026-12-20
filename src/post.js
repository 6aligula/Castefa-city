/**
 * Postprocesado: oclusión ambiental (GTAO), bloom suave y salida con mapeo
 * de tonos. En dispositivos táctiles o con ?post=0 se dibuja directo.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 * - El mapeo de tonos y el paso a sRGB los hace OutputPass: los shaders
 *   propios (sky.js) deben incluir <tonemapping_fragment> y
 *   <colorspace_fragment>, que Three anula al dibujar en un render target.
 * - Mide el coste con window.castefa.state().render (F-REN-01).
 */
import * as T from 'three'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'

/**
 * @param {T.WebGLRenderer} renderer
 * @param {T.Scene} scene
 * @param {T.Camera} camera
 * @param {{enabled:boolean}} options
 * @returns {{enabled:boolean, render:()=>void, setSize:(w:number,h:number)=>void}}
 */
export function createPost(renderer, scene, camera, {enabled}) {
  if (!enabled) return {enabled, render: () => renderer.render(scene, camera), setSize() {}}
  const size = renderer.getDrawingBufferSize(new T.Vector2())
  // Multisampled HDR buffer: antialiasing survives the passes.
  const target = new T.WebGLRenderTarget(size.x, size.y, {type: T.HalfFloatType, samples: 4})
  const composer = new EffectComposer(renderer, target)
  composer.addPass(new RenderPass(scene, camera))
  const ao = new GTAOPass(scene, camera, size.x, size.y)
  // Scene in metres: contact shadow within ~1 m (under benches, wall feet).
  ao.updateGtaoMaterial({radius: .9, distanceExponent: 1.6, thickness: 1.2, scale: 1, samples: 12})
  ao.updatePdMaterial({lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12})
  ao.blendIntensity = .85
  // The AO normal pass ignores alpha: cut-out cards (tree crowns, nets) and
  // see-through surfaces would cast grey rectangles. Leave them out of it.
  const hideLinesAndPoints = ao._overrideVisibility.bind(ao)
  ao._overrideVisibility = () => {
    hideLinesAndPoints()
    scene.traverse(o => {
      const m = o.material
      if (o.visible && o.isMesh && m && (m.alphaTest > 0 || m.transparent)) {
        o.visible = false
        ao._visibilityCache.push(o)
      }
    })
  }
  composer.addPass(ao)
  // Only very bright pixels bloom: the sun disc, specular glints on the sea.
  const bloom = new UnrealBloomPass(new T.Vector2(size.x / 2, size.y / 2), .28, .55, .92)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())
  return {
    enabled,
    render: () => composer.render(),
    setSize(w, h) {
      composer.setPixelRatio(renderer.getPixelRatio())
      composer.setSize(w, h)
    },
  }
}
