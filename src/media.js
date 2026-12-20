/**
 * Recursos fotográficos: texturas PBR y cielos HDR de Poly Haven (CC0),
 * guardados en public/media/. Se cargan todos antes de empezar la partida.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 * - Nada se descarga en tiempo de ejecución: los archivos viajan con el
 *   juego. En la demo sin conexión (Castefa-City.html) van incrustados como
 *   data URL en #offline-media, que crea scripts/standalone.mjs.
 * - Para añadir una textura: deja `nombre.jpg`, `nombre-nor.jpg` (normales
 *   OpenGL) y `nombre-arm.jpg` (AO, rugosidad, metal) en public/media/tex/,
 *   añádela a TEXTURES y su origen y licencia a public/media/CREDITOS.txt.
 */
import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'

/** Juegos de texturas PBR disponibles en public/media/tex/. */
export const TEXTURES = ['sand', 'asphalt', 'stucco', 'planks', 'grass', 'concrete', 'hillside', 'jersey', 'bark', 'palm', 'stone']
/** Atlas de ramitas con transparencia (ambientCG, CC0) para foliage.js. */
export const SPRITES = ['leaves', 'needles']
/** Cielos: foto de la mitad superior (jpg) y HDR de 1K para la luz de entorno. */
export const SKIES = ['day', 'dusk']

const offline = (() => {
  const el = typeof document !== 'undefined' && document.getElementById('offline-media')
  return el ? JSON.parse(el.textContent) : null
})()

/** URL de un recurso de public/media, o su data URL en la demo sin conexión. */
export function mediaUrl(path) {
  if (offline) {
    if (!offline[path]) throw Error('Recurso sin incrustar en la demo: ' + path)
    return offline[path]
  }
  return './media/' + path
}

const textureLoader = new T.TextureLoader()

function texture(path, srgb) {
  return textureLoader.loadAsync(mediaUrl(path)).then(tex => {
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace
    tex.anisotropy = 8
    return tex
  })
}

/** Color medio de una imagen, en lineal, para teñir sin cambiar el brillo. */
function meanColor(image) {
  const c = document.createElement('canvas')
  c.width = c.height = 8
  const g = c.getContext('2d')
  g.drawImage(image, 0, 0, 8, 8)
  const d = g.getImageData(0, 0, 8, 8).data
  const sum = [0, 0, 0]
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += d[i + k]
  return new T.Color().setRGB(sum[0] / 64 / 255, sum[1] / 64 / 255, sum[2] / 64 / 255, T.SRGBColorSpace)
}

/**
 * Carga todos los recursos.
 * @returns {Promise<{tex:Object<string,{map:T.Texture,normal:T.Texture,arm:T.Texture,mean:T.Color}>,
 *   sky:Object<string,{photo:T.Texture,hdr:T.DataTexture}>, sprites:Object<string,T.Texture>}>}
 */
export async function loadMedia() {
  const hdr = new HDRLoader().setDataType(T.FloatType)
  const [sets, skies, sprites] = await Promise.all([
    Promise.all(TEXTURES.map(async name => {
      const [map, normal, arm] = await Promise.all([
        texture('tex/' + name + '.jpg', true),
        texture('tex/' + name + '-nor.jpg', false),
        texture('tex/' + name + '-arm.jpg', false),
      ])
      return [name, {map, normal, arm, mean: meanColor(map.image)}]
    })),
    Promise.all(SKIES.map(async name => {
      const [photo, data] = await Promise.all([
        texture('sky/' + name + '.jpg', true),
        hdr.loadAsync(mediaUrl('sky/' + name + '.hdr')),
      ])
      photo.wrapT = T.ClampToEdgeWrapping
      return [name, {photo, hdr: data}]
    })),
    Promise.all(SPRITES.map(async name => [name, await texture('tex/' + name + '.png', true)])),
  ])
  return {tex: Object.fromEntries(sets), sky: Object.fromEntries(skies), sprites: Object.fromEntries(sprites)}
}
