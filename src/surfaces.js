/**
 * Materiales de superficie PBR: textura fotográfica (Poly Haven, CC0) en
 * proyección triplanar + detalle procedural encima. Asfalto, panot, estuco,
 * césped, arena, madera y tejido de la ropa.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 * - La geometría del decorado no tiene UV: las texturas se proyectan desde la
 *   posición en el mundo (triplanar), así que no hay costuras ni hay que
 *   desplegar nada. `scale` = repeticiones por metro.
 * - Llama a useMedia() con el resultado de media.js › loadMedia() ANTES de
 *   construir el mundo. Sin recursos (pruebas), quedan solo los patrones.
 * - Los patrones se desvanecen con la distancia (fwidth) para evitar moiré.
 * - Referencias: panot de 20 × 20 cm de las aceras del área de Barcelona y
 *   asfalto gris claro de Castelldefels (Street View, 2026).
 */
import * as T from 'three'

let media = null
/** Registra las texturas cargadas por media.js para los materiales que se creen después. */
export function useMedia(loaded) { media = loaded }

/** Ruido de valor 3D y fbm compartidos por todos los shaders de este módulo. */
export const NOISE_GLSL = `
float sHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float sNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(sHash(i),sHash(i+vec3(1,0,0)),f.x),mix(sHash(i+vec3(0,1,0)),sHash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(sHash(i+vec3(0,0,1)),sHash(i+vec3(1,0,1)),f.x),mix(sHash(i+vec3(0,1,1)),sHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float sFbm(vec3 p){return sNoise(p)*.5+sNoise(p*2.03)*.25+sNoise(p*4.11)*.125+sNoise(p*8.07)*.0625;}
`

const TRIPLANAR_GLSL = `
uniform sampler2D tMap, tNor, tArm;
uniform vec3 tMean;
uniform float tScale, tTint, tBump, tAo;
vec3 triW(vec3 n){vec3 w=pow(abs(n),vec3(4.));return w/(w.x+w.y+w.z);}
vec4 tri(sampler2D t, vec3 p, vec3 w){
  return texture2D(t,p.zy)*w.x + texture2D(t,p.xz)*w.y + texture2D(t,p.xy)*w.z;
}
`

/**
 * Prepara un material con patrón procedural y, opcionalmente, textura PBR.
 * @param {T.Material} material MeshStandardMaterial (o Lambert sin textura)
 * @param {string} key clave única del programa
 * @param {object} [o]
 * @param {string} [o.body] GLSL que modifica `diffuseColor.rgb` usando
 *   `sPos` (posición) y `sN` (normal)
 * @param {'world'|'object'} [o.space] object para mallas animadas
 * @param {string} [o.set] juego de texturas de media.js › TEXTURES
 * @param {number} [o.scale] repeticiones de la textura por metro
 * @param {number} [o.tint] 1: color por vértice con el detalle de la foto;
 *   0: color de la foto
 * @param {number} [o.bump] intensidad del mapa de normales
 * @param {number} [o.ao] cuánto oscurece la oclusión de la textura
 * @param {string} [o.mask] expresión GLSL (0–1) sobre `vc`, el color por vértice,
 *   que limita dónde actúa la textura (p. ej. la ropa y no la piel)
 * @param {boolean} [o.flip] voltear la normal en caras traseras (doble cara);
 *   false si las normales ya miran al espectador (relieve del horizonte)
 */
export function surface(material, key, {body = '', space = 'world', set = null, scale = 1, tint = 1, bump = 1, ao = .6, flip = true, mask = '1.'} = {}) {
  // Textures are looked up when the shader compiles (first render), so
  // materials created before loadMedia() finishes still get them.
  const textures = () => set && media?.tex[set]
  material.onBeforeCompile = shader => {
    const tex = textures()
    const world = space === 'world'
    shader.vertexShader = 'varying vec3 sPos;\nvarying vec3 sN;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>\nsPos = ${world ? '(modelMatrix * vec4(position, 1.)).xyz' : 'position'};
      sN = ${world ? 'normalize(mat3(modelMatrix) * normal)' : 'normal'};`)
    let frag = 'varying vec3 sPos;\nvarying vec3 sN;\n' + NOISE_GLSL
    // vc: vertex colour before texturing; tMask limits where the texture acts.
    let color = `#include <color_fragment>\nvec3 vc = diffuseColor.rgb;\nfloat tMask = clamp(${mask}, 0., 1.);\n`
    if (tex) {
      // En la ropa, proyectar en reposo fija el tejido al cuerpo, pero el
      // relieve debe girar con cada hueso y con el modelo, también al correr.
      if (!world) {
        shader.vertexShader = 'varying mat3 sToView;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          sToView = normalMatrix;
          #ifdef USE_SKINNING
            sToView = normalMatrix * mat3(skinMatrix);
          #endif
        `)
        frag += 'varying mat3 sToView;\n'
      }
      Object.assign(shader.uniforms, {
        tMap: {value: tex.map}, tNor: {value: tex.normal}, tArm: {value: tex.arm},
        tMean: {value: tex.mean}, tScale: {value: scale}, tTint: {value: tint},
        tBump: {value: bump}, tAo: {value: ao},
      })
      frag += TRIPLANAR_GLSL
      color += `
        vec3 tp = sPos * tScale, tw = triW(normalize(sN));
        vec3 tc = mix(tMean, tri(tMap, tp, tw).rgb, tMask);
        vec3 tarm = mix(vec3(1.), tri(tArm, tp, tw).rgb, tMask);
        // Tint: the vertex colour with the photo's brightness detail only
        // (dividing per channel would shift hues: grey rock turns purple).
        const vec3 LUMA = vec3(.2126, .7152, .0722);
        diffuseColor.rgb = mix(tc, diffuseColor.rgb * dot(tc, LUMA) / max(dot(tMean, LUMA), .02), tTint);
        diffuseColor.rgb *= mix(1., tarm.r, tAo);
      `
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= tarm.g;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          {
            // Whiteout blend of the three planar normal maps, in world space.
            vec3 n = normalize(sN);
            vec3 nx = texture2D(tNor, tp.zy).xyz * 2. - 1.;
            vec3 ny = texture2D(tNor, tp.xz).xyz * 2. - 1.;
            vec3 nz = texture2D(tNor, tp.xy).xyz * 2. - 1.;
            nx.xy *= tBump * tMask; ny.xy *= tBump * tMask; nz.xy *= tBump * tMask;
            nx = vec3(nx.xy + n.zy, abs(nx.z) * n.x);
            ny = vec3(ny.xy + n.xz, abs(ny.z) * n.y);
            nz = vec3(nz.xy + n.xy, abs(nz.z) * n.z);
            vec3 wn = normalize(nx.zyx * tw.x + ny.xzy * tw.y + nz.xyz * tw.z);
            // Back faces of double-sided meshes (palm fronds) face the other way.
            vec3 reliefNormal = normalize(${world ? 'mat3(viewMatrix)' : 'sToView'} * wn) * ${flip ? 'faceDirection' : '1.'};
            normal = normalize(mix(normal, reliefNormal, tMask));
          }`)
    }
    shader.fragmentShader = frag + shader.fragmentShader.replace('#include <color_fragment>', color + body)
  }
  material.customProgramCacheKey = () => key + (textures() ? ':' + set : '')
  return material
}

/** Atajo de surface() solo con patrón procedural (compatibilidad). */
export function pattern(material, key, body, space = 'world') {
  return surface(material, key, {body, space})
}

/**
 * Material base del decorado (Batch): elige la textura por el color de cada
 * vértice. Marrones poco saturados (madera de postes, tablones, troncos) →
 * tablones; el resto → hormigón con relieve suave, que da poro a fachadas,
 * mobiliario y piedra. Así toda la geometría procedural gana detalle sin
 * marcar pieza a pieza.
 * @param {T.MeshStandardMaterial} material
 * @param {string} extra GLSL adicional sobre `diffuseColor.rgb`
 */
export function autoSurface(material, extra = '') {
  const ready = () => media?.tex.planks && media?.tex.concrete
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 sPos;\nvarying vec3 sN;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>\nsPos = (modelMatrix * vec4(position, 1.)).xyz;\nsN = normalize(mat3(modelMatrix) * normal);`)
    let frag = 'varying vec3 sPos;\nvarying vec3 sN;\n' + NOISE_GLSL
    let color = '#include <color_fragment>\n'
    if (ready()) {
      const {planks: w, concrete: c} = media.tex
      Object.assign(shader.uniforms, {
        wMap: {value: w.map}, wNor: {value: w.normal}, wArm: {value: w.arm}, wMean: {value: w.mean},
        cMap: {value: c.map}, cNor: {value: c.normal}, cArm: {value: c.arm}, cMean: {value: c.mean},
      })
      frag += `
        uniform sampler2D wMap, wNor, wArm, cMap, cNor, cArm;
        uniform vec3 wMean, cMean;
        vec3 triW(vec3 n){vec3 w=pow(abs(n),vec3(4.));return w/(w.x+w.y+w.z);}
        vec4 tri(sampler2D t, vec3 p, vec3 w){
          return texture2D(t,p.zy)*w.x + texture2D(t,p.xz)*w.y + texture2D(t,p.xy)*w.z;
        }
        vec3 triN(sampler2D t, vec3 p, vec3 w, vec3 n, float bump){
          vec3 nx = texture2D(t, p.zy).xyz * 2. - 1., ny = texture2D(t, p.xz).xyz * 2. - 1., nz = texture2D(t, p.xy).xyz * 2. - 1.;
          nx.xy *= bump; ny.xy *= bump; nz.xy *= bump;
          nx = vec3(nx.xy + n.zy, abs(nx.z) * n.x);
          ny = vec3(ny.xy + n.xz, abs(ny.z) * n.y);
          nz = vec3(nz.xy + n.xy, abs(nz.z) * n.z);
          return normalize(nx.zyx * w.x + ny.xzy * w.y + nz.xyz * w.z);
        }
      `
      color += `
        vec3 vc = diffuseColor.rgb;
        float hi = max(vc.r, max(vc.g, vc.b)), lo = min(vc.r, min(vc.g, vc.b));
        float sat = (hi - lo) / max(hi, 1e-3);
        // Wood: brown (r > g > b, g/r not too low), moderately saturated, not bright.
        float wood = smoothstep(.3, .4, sat) * (1. - smoothstep(.86, .93, sat))
          * smoothstep(.4, .5, vc.g / max(vc.r, 1e-3)) * step(vc.b, vc.g)
          * (1. - smoothstep(.62, .8, hi));
        vec3 sn = normalize(sN), tw = triW(sn);
        vec3 pw = sPos * .55, pc = sPos * .4;
        const vec3 LUMA = vec3(.2126, .7152, .0722);
        vec3 detail = mix(vec3(dot(tri(cMap, pc, tw).rgb, LUMA) / dot(cMean, LUMA)), tri(wMap, pw, tw).rgb / wMean, wood);
        diffuseColor.rgb *= mix(vec3(1.), detail, mix(.55, 1., wood));
        vec3 tarm = mix(tri(cArm, pc, tw).rgb, tri(wArm, pw, tw).rgb, wood);
        diffuseColor.rgb *= mix(1., tarm.r, .4);
      `
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= mix(.95, 1., tarm.g);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          {
            vec3 wn = normalize(mix(triN(cNor, pc, tw, sn, .45), triN(wNor, pw, tw, sn, 1.), wood));
            // Back faces of double-sided meshes (palm fronds) face the other way.
            normal = normalize((viewMatrix * vec4(wn, 0.)).xyz) * faceDirection;
          }`)
    }
    shader.fragmentShader = frag + shader.fragmentShader.replace('#include <color_fragment>', color + extra)
  }
  material.customProgramCacheKey = () => 'auto' + (ready() ? ':tex' : '')
  return material
}

/** Material PBR mate de color por vértice. */
const standard = (o = {}) => new T.MeshStandardMaterial({vertexColors: true, roughness: 1, metalness: 0, ...o})

/**
 * Asfalto: árido claro y oscuro, parches de reasfaltado, manchas de aceite en
 * el centro del carril y polvo de arena cerca de la playa.
 */
export function asphalt() {
  return surface(standard(), 'asphalt', {set: 'asphalt', scale: .45, tint: .55, body: `
    vec2 p = sPos.xz;
    float fade = 1. - smoothstep(.02, .09, fwidth(p.x));
    float aggregate = (sHash(floor(vec3(p * 38., 0.))) - .5) * .22 * fade;
    float patches = smoothstep(.55, .7, sNoise(vec3(p * .045, 3.))) * -.07;
    float wear = (sFbm(vec3(p * .35, 7.)) - .5) * .16;
    float stain = smoothstep(.74, .86, sNoise(vec3(p * .6, 11.))) * -.12;
    diffuseColor.rgb *= 1. + aggregate * .5 + patches + wear + stain;
  `})
}

/**
 * Panot de cuatro pastillas: baldosas de 20 cm con junta oscura y cuatro
 * relieves circulares, más suciedad y baldosas sueltas de otro tono.
 */
export function panot() {
  return surface(standard(), 'panot', {set: 'concrete', scale: .5, tint: 1, bump: .8, body: `
    vec2 p = sPos.xz / .2;
    vec2 cell = floor(p), f = fract(p);
    float fade = 1. - smoothstep(.08, .35, fwidth(p.x));
    float joint = 1. - smoothstep(.0, .045, min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)));
    vec2 q = fract(f * 2.) - .5;
    float dot4 = 1. - smoothstep(.27, .31, length(q));
    float tone = (sHash(vec3(cell, 1.)) - .5) * .08;
    float dirt = (sFbm(vec3(sPos.xz * .5, 5.)) - .5) * .18;
    diffuseColor.rgb *= 1. + (tone - joint * .28 + dot4 * .06) * fade + dirt;
  `})
}

/**
 * Añade a un material de fachada estuco irregular, humedad en la base y
 * chorretones verticales de lluvia.
 * @param {T.Material} material
 */
export function stucco(material) {
  return surface(material, 'stucco', {set: 'stucco', scale: .5, tint: 1, bump: .7, ao: .3, body: `
    float plaster = (sFbm(vec3(sPos * 2.2)) - .5) * .1 + (sNoise(sPos * 23.) - .5) * .05;
    float damp = (1. - smoothstep(.0, 1.1, sPos.y)) * .12 * sNoise(sPos * .9);
    float streak = smoothstep(.62, .95, sNoise(vec3(sPos.x * 3.1 + sPos.z * 3.1, sPos.y * .12, 2.))) * .07;
    diffuseColor.rgb *= 1. + plaster * .5 - damp - streak;
  `})
}

/**
 * Tejido y piel de los personajes, en espacio del objeto para que la textura
 * siga al cuerpo. Las telas llevan trama fina y arrugas; la piel solo una
 * variación suave (zonas de sol, rubor).
 * @param {T.Material} material material de color por vértice
 * @param {string} [mask] GLSL: 1 donde hay tela. Por defecto, todo lo que no
 *   tenga color de piel (mallas sin atributo `kind`)
 * @param {string} [extra] GLSL añadido tras el patrón (actors/skin.js)
 */
export function cloth(material, mask = null, extra = '') {
  // Skin: warm (red clearly above blue) and red ≥ green. Fabrics get the
  // cotton jersey photo texture with its knit relief; skin keeps a soft
  // procedural variation.
  mask ??= '1. - step(.12, vc.r - vc.b) * step(vc.g, vc.r)'
  return surface(material, 'cloth', {set: 'jersey', space: 'object', scale: 9, tint: 1, bump: .9, ao: .2,
    mask, body: `
    vec3 p = sPos;
    float folds = (sFbm(vec3(p.x * 11., p.y * 5., p.z * 11.)) - .5) * .3;
    float skinVar = (sNoise(p * 26.) - .5) * .08;
    diffuseColor.rgb *= 1. + mix(folds, skinVar, 1. - tMask);
  ` + extra})
}

/**
 * Césped mediterráneo en verano: briznas finas, matas más oscuras y calvas
 * secas amarillentas donde no llega el riego.
 */
export function lawn() {
  return surface(standard(), 'lawn', {set: 'grass', scale: .6, tint: .6, bump: 1, body: `
    vec2 p = sPos.xz;
    float fade = 1. - smoothstep(.02, .12, fwidth(p.x));
    float blades = (sHash(floor(vec3(p * 22., 0.))) - .5) * .24 * fade;
    float clumps = (sFbm(vec3(p * .7, 2.)) - .5) * .3;
    float dry = smoothstep(.58, .78, sFbm(vec3(p * .09, 9.)));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.45, 1.2, .62), dry * .75);
    diffuseColor.rgb *= 1. + blades * .4 + clumps;
  `})
}

/**
 * Arena de playa fotográfica con ondulaciones de viento procedurales.
 * @param {string|number} color tono de la arena (seca o de duna)
 */
export function sand(color) {
  return surface(new T.MeshStandardMaterial({color, roughness: 1, metalness: 0}), 'sand', {set: 'sand', scale: .7, tint: .8, bump: 1.2, body: `
    vec2 p = sPos.xz;
    float wind = sin(p.x * 1.7 + p.y * .9 + 4. * sFbm(vec3(p * .3, 1.)));
    float c = (sFbm(vec3(p * .12, 4.)) - .5) * .16 + wind * .025;
    diffuseColor.rgb *= 1. + c;
  `})
}

/** Tablones de madera gastada (pasarelas, tarima de El Péndulo). */
export function planks() {
  return surface(standard(), 'planks', {set: 'planks', scale: .5, tint: .7, bump: 1})
}

/** Relieve de corteza con variación de tono entre troncos y humedad en el pie. */
export function bark(set='bark') {
  return surface(standard({side:T.DoubleSide}), 'bark', {
    set, scale:set==='palm'?.65:.86, tint:.62, bump:1.04, ao:.7, body:`
    diffuseColor.rgb *= .74 + .26 * smoothstep(.0, .48, sPos.y);
  `})
}

/** Sillería en coordenadas del edificio para que las juntas sigan sus ejes. */
export function masonry() {
  const mask='smoothstep(.19,.41,vc.r) * smoothstep(.12,.28,vc.g)'
  return surface(standard({side:T.DoubleSide}), 'masonry', {
    set:'stone', space:'object', scale:.32, tint:1, bump:1.08, ao:.72, mask, body:`
    float patina = sFbm(sPos * vec3(.43,.29,.43));
    float base = (1. - smoothstep(.0, 1.65, sPos.y)) * .34;
    diffuseColor.rgb *= 1. - (.32*patina + base) * tMask;
  `})
}

/** Losas de hormigón en patios y explanadas. Las juntas se atenúan en la lejanía. */
export function paving() {
  return surface(standard(), 'paving', {set:'concrete',scale:.31,tint:1,bump:.62,body:`
    vec2 p = sPos.xz / vec2(.8,.48);
    p.x += mod(floor(p.y),2.)*.5;
    float fade = 1. - smoothstep(.04,.32,length(fwidth(sPos.xz)));
    vec2 d = abs(fract(p)-.5);
    float gap = smoothstep(.483,.499,max(d.x,d.y));
    float tone = sHash(vec3(floor(p),8.))-.5;
    diffuseColor.rgb *= .96 + (tone*.15-gap*.29)*fade + .18*(sFbm(sPos*.4)-.5);
  `})
}
