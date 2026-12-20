/**
 * Cielo fotográfico y luz de entorno (IBL) a partir de dos HDR de Poly Haven:
 * tarde con cúmulos (sol a 48°) y puesta de sol (sol a 5°). Se funden según
 * la hora y se giran para que el sol de la foto coincida con el sol del juego,
 * que es el que proyecta las sombras (daylight.js).
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 * - Convención de Three.js para mapas equirectangulares:
 *   u = atan(z, x) / 2π + 0.5. SUN_U guarda la u del sol en cada foto
 *   (medido en el HDR de 1K).
 * - Las fotos jpg son solo la mitad superior: fila superior = cénit,
 *   inferior = horizonte.
 * - El sol del HDR se recorta al crear el entorno: la luz directa ya la pone
 *   la DirectionalLight de coast.js.
 */
import * as T from 'three'

const TAU = Math.PI * 2
/** u del sol en cada foto (día, atardecer). */
const SUN_U = {day: .5947, dusk: .6123}
/** Radiancia máxima del entorno antes de recortar el disco solar. */
const SUN_CLAMP = 6

const sunU = dir => Math.atan2(dir[2], dir[0]) / TAU + .5

/**
 * @param {T.Scene} scene
 * @param {T.WebGLRenderer} renderer
 * @param {{day:{photo:T.Texture,hdr:T.DataTexture},dusk:{photo:T.Texture,hdr:T.DataTexture}}} skies
 * @returns {{mesh:T.Mesh, uniforms:object, update:(camera:T.Camera, light:ReturnType<import('./daylight.js').daylight>)=>void}}
 *   uniforms: fotos, giros y bruma, para que el agua refleje el mismo cielo
 */
export function createSky(scene, renderer, skies) {
  const uniforms = {
    day: {value: skies.day.photo},
    dusk: {value: skies.dusk.photo},
    mixDusk: {value: 0},
    shiftDay: {value: 0},
    shiftDusk: {value: 0},
    haze: {value: new T.Color()},
  }
  const material = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    side: T.BackSide,
    fog: false,
    vertexShader: `
      varying vec3 vDir;
      void main(){
        vDir = position;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      uniform sampler2D day, dusk;
      uniform float mixDusk, shiftDay, shiftDusk;
      uniform vec3 haze;
      varying vec3 vDir;
      void main(){
        vec3 v = normalize(vDir);
        float u = atan(v.z, v.x) / ${TAU} + .5;
        float elev = asin(clamp(v.y, 0., 1.)) / ${Math.PI / 2};
        // Slightly above the bottom row: the last pixels of the crop are the
        // photo's own horizon line.
        float y = max(elev, .004);
        // u jumps from 1 to 0 behind the camera: take derivatives from whichever
        // of u and u+0.5 is continuous here, or the mip level spikes (a seam).
        float u2 = fract(u + .5);
        vec2 dx = vec2(abs(dFdx(u)) < abs(dFdx(u2)) ? dFdx(u) : dFdx(u2), dFdx(y));
        vec2 dy = vec2(abs(dFdy(u)) < abs(dFdy(u2)) ? dFdy(u) : dFdy(u2), dFdy(y));
        vec3 a = textureGrad(day, vec2(u + shiftDay, y), dx, dy).rgb;
        vec3 b = textureGrad(dusk, vec2(u + shiftDusk, y), dx, dy).rgb;
        vec3 c = mix(a, b, mixDusk);
        // Sea haze at the horizon so the photo meets the Garraf and the water.
        c = mix(c, haze, (1. - smoothstep(0., .09, elev)) * .72);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(new T.SphereGeometry(1600, 48, 24), material)
  mesh.renderOrder = -3
  mesh.frustumCulled = false
  scene.add(mesh)

  // Environment: blend both HDRs with their suns aligned, clamp the solar disc
  // and prefilter with PMREM. Rebuilt only when the light changes noticeably.
  const pmrem = new T.PMREMGenerator(renderer)
  const {width: w, height: h} = skies.day.hdr.image
  const pixels = new Float32Array(w * h * 4)
  const blended = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.FloatType)
  blended.mapping = T.EquirectangularReflectionMapping
  blended.colorSpace = T.LinearSRGBColorSpace
  blended.magFilter = blended.minFilter = T.LinearFilter
  let target = null, lastU = -1, lastMix = -1

  function rebuild(u, k) {
    const A = skies.day.hdr.image.data, B = skies.dusk.hdr.image.data
    const da = Math.round((SUN_U.day - u) * w), db = Math.round((SUN_U.dusk - u) * w)
    for (let y = 0; y < h; y++) {
      const row = y * w
      for (let x = 0; x < w; x++) {
        const i = (row + x) * 4
        const ia = (row + ((x + da) % w + w) % w) * 4, ib = (row + ((x + db) % w + w) % w) * 4
        for (let c = 0; c < 3; c++) pixels[i + c] = Math.min(SUN_CLAMP, A[ia + c] * (1 - k) + B[ib + c] * k)
        pixels[i + 3] = 1
      }
    }
    blended.needsUpdate = true
    const next = pmrem.fromEquirectangular(blended)
    target?.dispose()
    target = next
    scene.environment = target.texture
  }

  return {
    mesh,
    uniforms,
    update(camera, light) {
      mesh.position.copy(camera.position)
      const u = sunU(light.dir), k = light.dusk
      uniforms.mixDusk.value = k
      uniforms.shiftDay.value = SUN_U.day - u
      uniforms.shiftDusk.value = SUN_U.dusk - u
      uniforms.haze.value.setRGB(...light.fog, T.SRGBColorSpace)
      if (Math.abs(u - lastU) > .004 || Math.abs(k - lastMix) > .02) {
        lastU = u
        lastMix = k
        rebuild(u, k)
      }
    },
  }
}
