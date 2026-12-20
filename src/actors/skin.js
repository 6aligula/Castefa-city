/**
 * Material de las personas: tela, piel, pelo y ojos en una sola malla y un
 * solo draw call. Cada vértice lleva su tipo en el atributo `kind`
 * (Shapes.kindOf): 0 tela, 1 piel, 2 pelo, 3 brillo (ojos, gafas, reloj).
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 * - Tela: tejido de algodón fotográfico (surfaces.js › cloth, media `jersey`).
 * - Piel: poro procedural, rubor y una luz cálida de "subsurface" en la zona
 *   de transición luz-sombra (envoltura de la luz del sol), como la piel real
 *   cuando la luz la atraviesa un poco. Rugosidad media con brillo suave.
 * - Pelo: mechones finos y brillo anisótropo aproximado (bandas a lo largo).
 * - Sin atributo `kind` (mallas antiguas) todo cuenta como tela.
 * La piel y el pelo son 100 % procedurales: no hay textura externa que
 * acreditar.
 */
import * as THREE from 'three'
import { cloth } from '../surfaces.js'
import { HEAD_SCALE } from './head.js'

/**
 * Crea el material compartido de las personas.
 * @returns {THREE.MeshStandardMaterial}
 */
export function personMaterial() {
  const m = cloth(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0 }),
    'step(.5, vKind) < .5 ? 1. : 0.', `
    float isBeard = 1. - step(.5, abs(vKind - 4.));
    float isSkin = 1. - step(.5, abs(vKind - 1.)) + isBeard;
    float isHair = 1. - step(.5, abs(vKind - 2.));
    float isGloss = step(2.5, vKind) * (1. - isBeard);
    vec3 q = sPos;
    // Skin: fine pores, larger blotches (sun, flush) and slightly redder lips/cheeks.
    float pores = sNoise(q * 420.) * .6 + sNoise(q * 190.) * .4;
    float blotch = sFbm(q * 18.);
    diffuseColor.rgb *= 1. + isSkin * ((pores - .5) * .07 + (blotch - .5) * .1);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, .96, .94), isSkin * smoothstep(.55, .8, blotch));
    // Face depth without geometry (bind-pose object space, face at +Z):
    // eye sockets, shadow under the nose and flushed cheeks.
    // Undo the head scale (head.js › HEAD_SCALE) to use the modelled coordinates.
    vec3 hq = vec3(0., 1.52, .03) + (q - vec3(0., 1.52, .03)) / ${HEAD_SCALE.toFixed(3)};
    float face = isSkin * step(1.5, q.y) * smoothstep(.06, .1, hq.z);
    vec2 eo = vec2(abs(hq.x) - .035, hq.y - 1.648);
    float socket = exp(-(eo.x * eo.x / .0005 + eo.y * eo.y / .00022));
    vec2 ck = vec2(abs(hq.x) - .056, hq.y - 1.607);
    float cheek = exp(-(ck.x * ck.x / .0007 + ck.y * ck.y / .0005));
    float underNose = exp(-(hq.x * hq.x / .0004 + (hq.y - 1.594) * (hq.y - 1.594) / .00003));
    diffuseColor.rgb *= 1. - face * (socket * .2 + underNose * .1);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.07, .9, .88), face * cheek * .55);
    // Stubble: jaw, chin and moustache, a fine grain of dark hair roots.
    // Beard line: under the nose in the middle, dipping over the cheeks and
    // rising along the jaw to the sideburns.
    float ax = abs(hq.x);
    float top = 1.591 - .006 * smoothstep(.015, .04, ax) + .048 * smoothstep(.05, .1, ax);
    float jawLine = smoothstep(top + .005, top - .004, hq.y) * smoothstep(-.03, .01, hq.z);
    float lipGap = exp(-(hq.x * hq.x / .00025 + (hq.y - 1.58) * (hq.y - 1.58) / .00001));
    float roots = .55 + .45 * sNoise(q * 900.);
    float stubble = isBeard * clamp(jawLine - lipGap, 0., 1.) * roots;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13, .09, .075), stubble * .55);
    // Hair: thin strands running down the head, with lighter tips.
    float strand = sNoise(vec3(q.x * 520., q.y * 26., q.z * 520.));
    diffuseColor.rgb *= 1. + isHair * ((strand - .5) * .45 + smoothstep(.6, .9, sNoise(q * 60.)) * .12);
    sSkin = isSkin; sHair = isHair; sGloss = isGloss; sStrand = strand;
  `)
  const base = m.onBeforeCompile
  m.onBeforeCompile = (shader, renderer) => {
    base(shader, renderer)
    shader.vertexShader = 'attribute float kind;\nvarying float vKind;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = kind;')
    shader.fragmentShader = 'varying float vKind;\nfloat sSkin = 0., sHair = 0., sGloss = 0., sStrand = .5;\n' + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .52 + (sStrand - .5) * .1, sSkin);
        roughnessFactor = mix(roughnessFactor, .62 + sStrand * .2, sHair);
        roughnessFactor = mix(roughnessFactor, .4, sGloss);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        // Dark hair and the eyes would mirror the bright sky and turn grey.
        reflectedLight.indirectSpecular *= 1. - .75 * sHair - .8 * sGloss;
        #if NUM_DIR_LIGHTS > 0
        {
          // Cheap subsurface scattering: wrapped sunlight minus plain Lambert
          // leaves a warm band where light turns into shadow.
          float nl = dot(normal, directionalLights[0].direction);
          float wrap = max(0., (nl + .55) / 1.55) - max(0., nl);
          reflectedLight.directDiffuse += sSkin * wrap * directionalLights[0].color
            * diffuseColor.rgb * vec3(.8, .3, .2) * .55;
        }
        #endif`)
  }
  m.customProgramCacheKey = () => 'person'
  return m
}
