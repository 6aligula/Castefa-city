/**
 * Follaje de las copas, matorrales y palmeras. La luz sigue el volumen de la
 * rama, incluso al mirar el reverso de una hoja a contraluz.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 * - Atlas de cuatro columnas. Las tres primeras contienen ramillas de
 *   ambientCG (CC0), de hoja ancha arriba y de conífera abajo. La última
 *   contiene una hoja pinnada completa, con nervio central y foliolos.
 * - Todo se dibuja en el mismo b.foliage y material, incluidas las palmas.
 */
import * as T from 'three'
import {random, TAU} from './shapes.js'

// Recortes de los dos atlas de 1024 px. El tallo de las coníferas está a la derecha.
const SPRIGS = [[85, 55, 190, 424], [389, 60, 222, 430], [740, 80, 200, 400],
  [90, 570, 210, 405], [478, 580, 170, 390], [735, 570, 210, 418]]
const BRANCHES = [[280, 59, 458, 222], [78, 310, 854, 324], [43, 649, 925, 352]]

function cluster(g, image, pine, rng) {
  // Cada rama principal se abre a una altura y un ángulo diferentes. Los
  // brotes comparten tallo y dejan ver el cielo entre los grupos de hojas.
  const sprites = pine ? BRANCHES : SPRIGS
  const spread = pine ? 8 : 9
  const phase = rng() * TAU
  for (let i = 0; i < spread; i++) {
    const theta = phase + (i + rng() * .52) * TAU / spread
    const radius = 35 + rng() * 74
    const x = Math.sin(theta) * radius, y = -Math.cos(theta) * radius
    g.strokeStyle = pine ? '#4b4933' : '#695539'
    g.lineWidth = 3.2
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(x, y)
    g.stroke()
    for (let j = 0; j < 5; j++) {
      const [sx,sy,sw,sh] = sprites[Math.floor(rng() * sprites.length)]
      const extent = Math.min(232 - radius, (pine ? 127 : 108) + rng() * 83)
      const scale = extent / (pine ? sw : sh)
      const w = sw * scale, h = sh * scale
      const t = .26 + j * .18
      g.save()
      g.translate(x * t, y * t)
      g.rotate(theta + (pine ? Math.PI / 2 : 0) + (j % 2 ? 1 : -1) * (1 - t) * (rng() + .6))
      g.drawImage(image, sx, sy, sw, sh, pine ? -w : -w / 2, pine ? -h / 2 : -h, w, h)
      g.restore()
    }
  }
  // Sombra suave en la parte interior de la rama.
  const shade = g.createRadialGradient(0, 0, 5, 0, 0, 201)
  shade.addColorStop(0, 'rgba(23,26,12,.44)')
  shade.addColorStop(1, 'rgba(38,40,17,0)')
  g.globalCompositeOperation = 'source-atop'
  g.fillStyle = shade
  g.fillRect(-256,-256,512,512)
}

function palmTexture(g, rng) {
  // El raquis nace abajo, coincide con la espina de la geometría curva.
  // El ancho, la inclinación, el pliegue y el desgaste cambian hoja a hoja.
  g.translate(256,1024)
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 80; i++) {
      const t = (i + rng() * .27) / 80
      const y = -67 - t * 930
      const w = sign * (17 + Math.pow(Math.sin(Math.PI * t ** .81),.69) * (164 + rng() * 54))
      const dy = -Math.min(1011+y, (.48 + rng() * .34) * Math.abs(w) + 35)
      const thickness = 11 + rng() * 9
      const light = 31 + rng() * 17
      const hue = 74 + rng() * 13
      const dry = rng() < .11
      if (i > 6 && i < 71 && rng() < .036) continue
      g.beginPath()
      g.moveTo(0, y + thickness)
      g.quadraticCurveTo(w * .6, y + dy * .57 + thickness, w, y + dy)
      g.quadraticCurveTo(w * .65, y + dy * .77, 0, y - 3)
      const glow = g.createLinearGradient(0, y, w, y+dy)
      glow.addColorStop(0, 'hsl(80,34%,23%)')
      glow.addColorStop(.52, 'hsl(' + hue + ',39%,' + light + '%)')
      glow.addColorStop(1, dry ? '#b49555' : 'hsl(72,40%,' + (light+11) + '%)')
      g.fillStyle = glow
      g.fill()
      g.beginPath()
      g.moveTo(0,y+.42*thickness)
      g.quadraticCurveTo(w*.65, y+dy*.57+.12*thickness, w,y+dy)
      g.strokeStyle = 'rgba(234,232,153,.4)'
      g.lineWidth = 1.45
      g.stroke()
    }
  }
  g.beginPath()
  g.moveTo(-14,-4)
  g.lineTo(0,-1016)
  g.lineTo(14,-4)
  g.fillStyle='#bab16e'
  g.fill()
  g.strokeStyle='#756f37'
  g.lineWidth=1.6
  g.stroke()
}

function atlas(leaves, needles) {
  const c = document.createElement('canvas')
  c.width = 2048
  c.height = 1024
  const g = c.getContext('2d')
  const rng = random(77)
  for (let i = 0; i < 3; i++) for (const pine of [false,true]) {
    g.save()
    g.translate(256 + 512 * i, pine ? 768 : 256)
    cluster(g, pine ? needles : leaves, pine, rng)
    g.restore()
  }
  g.translate(1536,0)
  palmTexture(g, rng)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

let material = null

/**
 * Prepara el material de doble cara y compensa el oscurecimiento en los
 * bordes de hojas finas al reducir la textura para los niveles de distancia.
 * @param {{leaves:T.Texture, needles:T.Texture}} sprites
 */
export function initFoliage(sprites) {
  material = new T.MeshStandardMaterial({
    map: atlas(sprites.leaves.image, sprites.needles.image),
    vertexColors: true, alphaTest: .34, alphaToCoverage: true,
    side: T.DoubleSide, roughness: .92, metalness: 0, envMapIntensity: .65,
  })
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb /= mix(1., max(.35, diffuseColor.a), .75);`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        // La normal es volumétrica. La orientación del plano no debe invertirla.
        normal *= faceDirection;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          // Una parte cálida de la luz del sol atraviesa la lámina de la hoja.
          float backLit = max(0., dot(-normal,directionalLights[0].direction));
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.092,.077,.044)
             * directionalLights[0].color * backLit;
        #endif`)
  }
}

/** Material del follaje, o null si no hay sprites (pruebas, arranque). */
export const foliageMaterial = () => material

const tmp = new T.Vector3(), nor = new T.Vector3(), col = new T.Color()
const corners = [[-1,-1,0,0],[1,-1,1,0],[1,1,1,1],[-1,1,0,1]]

/**
 * Añade un racimo con ramas orientadas en las tres dimensiones.
 * @param {import('./shapes.js').Batch} f lote de follaje
 * @param {number|T.Color} color tinte sobre la fotografía
 * @param {number[]} c centro del racimo [x, y, z]
 * @param {number[]} r semiejes [rx, ry, rz]
 * @param {'leaf'|'pine'} kind
 * @param {number[]} canopy centro de toda la copa, para las normales
 * @param {() => number} rng
 * @param {number} [cards] número de planos, menor en los brotes terminales
 */
export function canopyCards(f, color, c, r, kind, canopy, rng, cards = kind === 'pine' ? 3 : 4) {
  const pine = kind === 'pine', width = Math.max(r[0],r[2])
  const v0 = pine ? 0 : .5
  col.set(color)
  const phase = (c[0]+c[2])*4.78
  for (let k = 0; k < cards; k++) {
    // Combinación de planos oblicuos y verticales. Seis muestras por plano
    // para que el resto del decorado mantenga la misma secuencia aleatoria.
    const yaw = phase + k * 2.4 + (rng()-.5)*.8
    const tilt = k===0 ? 1.15 + rng()*.4 : (rng()-.5)*(pine ? 1.66 : 1.15)
    const ax = Math.cos(yaw), az = -Math.sin(yaw)
    const by = Math.cos(tilt), bx = -az*Math.sin(tilt), bz = ax*Math.sin(tilt)
    const w = width * (.99+rng()*.42)
    const h = (k===0 ? width : r[1]) * (1.04 + rng()*.38)
    const u0 = Math.floor(rng()*3)/4
    const mirror = rng()<.5
    const j = f.pos.length / 3
    for (const [sx, sy, u, v] of corners) {
      tmp.set(c[0]+ax*sx*w+bx*sy*h, c[1]+by*sy*h, c[2]+az*sx*w+bz*sy*h)
      f.pos.push(tmp.x,tmp.y,tmp.z)
      nor.set(tmp.x-canopy[0], (tmp.y-canopy[1])*(pine?1.8:1), tmp.z-canopy[2])
      nor.y += width*.72
      nor.normalize()
      f.norm.push(nor.x,nor.y,nor.z)
      const shade = (.88 + .16*sy*by) * (pine ? 1.55 : 1.07)
      f.rgb.push(col.r*shade,col.g*shade,col.b*shade)
      f.uv.push(u0+(mirror ? 1-u : u)*.25,v0+v*.5)
    }
    f.indices.push(j,j+1,j+2,j,j+2,j+3)
  }
}

/**
 * Arbusto compacto con hojas densas. El interior queda en sombra y los
 * brotes sobresalen por encima y por los lados de la jardinera.
 */
export function hedge(b,x,y,z,color,radius=.5) {
  if (!b.foliage) return b.oval(0x66783b,x,y,z,radius,radius*.84,radius)
  const rng = random(Math.round(x*1019+z*109))
  for(let i=0;i<5;i++){
    const a=TAU*i/5
    const center=[x+Math.sin(a)*radius*.48, y+radius*rng()*.36, z+Math.cos(a)*radius*.48]
    canopyCards(b.foliage,color,center,[radius*.67,radius*.72,radius*.61],'leaf',[x,y-.14,z],rng,3)
  }
}

const axis = new T.Vector3(), tangent = new T.Vector3(), binormal = new T.Vector3()

/**
 * Construye un tubo curvado con conicidad y estrías longitudinales. Los
 * anillos contiguos comparten vértices para evitar cortes en la corteza.
 * @param {import('./shapes.js').Batch} b lote de corteza
 * @param {number} color tono de la madera
 * @param {number[][]} knots centros de los anillos [x,y,z,radio,sombra]
 * @param {number} sides número de aristas de cada anillo
 */
export function branch(b, color, knots, sides) {
  col.set(color)
  const base = b.pos.length / 3
  for (let i=0;i<knots.length;i++){
    const [x,y,z,r,shade=1]=knots[i]
    const prev=knots[i-1]??knots[i], next=knots[i+1]??knots[i]
    axis.set(next[0]-prev[0],next[1]-prev[1],next[2]-prev[2]).normalize()
    if(!i)tangent.set(Math.abs(axis.x)<.8?1:0,0,Math.abs(axis.x)<.8?0:1)
    binormal.crossVectors(axis,tangent).normalize()
    tangent.crossVectors(binormal,axis).normalize()
    for(let k=0;k<sides;k++){
      const a=TAU*k/sides
      nor.copy(tangent).multiplyScalar(Math.cos(a)).addScaledVector(binormal,Math.sin(a))
      const groove=Math.sin(k*17+2.6*x+z)
      const scale=r*(1+groove*.083)
      b.pos.push(x+scale*nor.x,y+scale*nor.y,z+scale*nor.z)
      b.norm.push(nor.x,nor.y,nor.z)
      const f=shade*(1+groove*.134)
      b.rgb.push(col.r*f,col.g*f,col.b*f)
      if(!i)continue
      const u=base+(i-1)*sides+k,v=base+(i-1)*sides+(k+1)%sides
      b.indices.push(u,v,v+sides,u,v+sides,u+sides)
    }
  }
}
