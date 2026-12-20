/**
 * Materiales de superficie con texturas procedurales (sin imágenes): asfalto,
 * aceras de panot, estuco de fachadas y tejido de la ropa.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Todo se
 * calcula en el shader a partir de la posición, así que no hay descargas ni
 * costuras. Los patrones se desvanecen con la distancia (fwidth) para evitar
 * moiré. Referencias: el panot de 20 × 20 cm de las aceras del área de
 * Barcelona (también en Castelldefels) y el asfalto gris claro de sus calles
 * (Street View, 2026).
 */
import * as T from 'three'

/** Ruido de valor 3D y fbm compartidos por todos los shaders de este módulo. */
export const NOISE_GLSL = `
float sHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float sNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(sHash(i),sHash(i+vec3(1,0,0)),f.x),mix(sHash(i+vec3(0,1,0)),sHash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(sHash(i+vec3(0,0,1)),sHash(i+vec3(1,0,1)),f.x),mix(sHash(i+vec3(0,1,1)),sHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float sFbm(vec3 p){return sNoise(p)*.5+sNoise(p*2.03)*.25+sNoise(p*4.11)*.125+sNoise(p*8.07)*.0625;}
`

/**
 * Inyecta un patrón en un material estándar de Three.js.
 * @param {T.Material} material
 * @param {string} key clave única del programa
 * @param {string} body GLSL que modifica `diffuseColor.rgb` usando `sPos`
 *   (posición) y `sN` (normal del objeto)
 * @param {'world'|'object'} space world para el decorado; object para mallas
 *   animadas, donde la textura debe moverse con el cuerpo
 */
export function pattern(material, key, body, space = 'world') {
  material.onBeforeCompile = shader => {
    const pos = space === 'world' ? '(modelMatrix * vec4(position, 1.)).xyz' : 'position'
    shader.vertexShader = 'varying vec3 sPos;\nvarying vec3 sN;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>\nsPos = ${pos};\nsN = normal;`)
    shader.fragmentShader = 'varying vec3 sPos;\nvarying vec3 sN;\n' + NOISE_GLSL +
      shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + body)
  }
  material.customProgramCacheKey = () => key
  return material
}

/**
 * Asfalto: árido claro y oscuro, parches de reasfaltado, manchas de aceite en
 * el centro del carril y polvo de arena cerca de la playa.
 */
export function asphalt() {
  return pattern(new T.MeshLambertMaterial({vertexColors: true}), 'asphalt', `
    vec2 p = sPos.xz;
    float fade = 1. - smoothstep(.02, .09, fwidth(p.x));
    float aggregate = (sHash(floor(vec3(p * 38., 0.))) - .5) * .22 * fade;
    float patches = smoothstep(.55, .7, sNoise(vec3(p * .045, 3.))) * -.07;
    float wear = (sFbm(vec3(p * .35, 7.)) - .5) * .16;
    float stain = smoothstep(.74, .86, sNoise(vec3(p * .6, 11.))) * -.12;
    diffuseColor.rgb *= 1. + aggregate + patches + wear + stain;
  `)
}

/**
 * Panot de cuatro pastillas: baldosas de 20 cm con junta oscura y cuatro
 * relieves circulares, más suciedad y baldosas sueltas de otro tono.
 */
export function panot() {
  return pattern(new T.MeshLambertMaterial({vertexColors: true}), 'panot', `
    vec2 p = sPos.xz / .2;
    vec2 cell = floor(p), f = fract(p);
    float fade = 1. - smoothstep(.08, .35, fwidth(p.x));
    float joint = 1. - smoothstep(.0, .045, min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)));
    vec2 q = fract(f * 2.) - .5;
    float dot4 = 1. - smoothstep(.27, .31, length(q));
    float tone = (sHash(vec3(cell, 1.)) - .5) * .08;
    float dirt = (sFbm(vec3(sPos.xz * .5, 5.)) - .5) * .18;
    diffuseColor.rgb *= 1. + (tone - joint * .28 + dot4 * .06) * fade + dirt;
  `)
}

/**
 * Añade a un material de fachada estuco irregular, humedad en la base y
 * chorretones verticales de lluvia.
 * @param {T.Material} material
 */
export function stucco(material) {
  return pattern(material, 'stucco', `
    float plaster = (sFbm(vec3(sPos * 2.2)) - .5) * .1 + (sNoise(sPos * 23.) - .5) * .05;
    float damp = (1. - smoothstep(.0, 1.1, sPos.y)) * .12 * sNoise(sPos * .9);
    float streak = smoothstep(.62, .95, sNoise(vec3(sPos.x * 3.1 + sPos.z * 3.1, sPos.y * .12, 2.))) * .07;
    diffuseColor.rgb *= 1. + plaster - damp - streak;
  `)
}

/**
 * Tejido y piel de los personajes, en espacio del objeto para que la textura
 * siga al cuerpo. Las telas llevan trama fina y arrugas; la piel solo una
 * variación suave (zonas de sol, rubor).
 * @param {T.Material} material material de color por vértice
 */
export function cloth(material) {
  return pattern(material, 'cloth', `
    vec3 p = sPos;
    float fade = 1. - smoothstep(.002, .012, fwidth(p.y));
    float weave = (sin(p.x * 900.) * sin(p.y * 900.) * .5) * .05 * fade;
    float folds = (sFbm(vec3(p.x * 11., p.y * 5., p.z * 11.)) - .5) * .38;
    float skin = (sNoise(p * 26.) - .5) * .08;
    // Skin tones are warm (red > blue clearly); fabrics get weave and folds.
    float isSkin = step(.12, diffuseColor.r - diffuseColor.b) * step(diffuseColor.g, diffuseColor.r);
    diffuseColor.rgb *= 1. + mix(weave + folds, skin, isSkin);
  `, 'object')
}

/**
 * Césped mediterráneo en verano: briznas finas, matas más oscuras y calvas
 * secas amarillentas donde no llega el riego.
 */
export function lawn() {
  return pattern(new T.MeshLambertMaterial({vertexColors: true}), 'lawn', `
    vec2 p = sPos.xz;
    float fade = 1. - smoothstep(.02, .12, fwidth(p.x));
    float blades = (sHash(floor(vec3(p * 22., 0.))) - .5) * .24 * fade;
    float clumps = (sFbm(vec3(p * .7, 2.)) - .5) * .3;
    float dry = smoothstep(.58, .78, sFbm(vec3(p * .09, 9.)));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.45, 1.2, .62), dry * .75);
    diffuseColor.rgb *= 1. + blades + clumps;
  `)
}
