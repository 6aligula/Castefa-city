/**
 * Material común de las personas. El atributo kind separa tela, piel, pelo,
 * ojos y barba. El relieve está en coordenadas del cuerpo en reposo y las
 * normales siguen al esqueleto cuando cambia de postura.
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo.
 */
import * as THREE from 'three'
import { cloth } from '../surfaces.js'
import { HEAD_SCALE, HEAD_PIVOT } from './head.js'

const surfaceDetail = `
  float isBeard = 1. - step(.5, abs(vKind - 4.));
  sSkin = 1. - step(.5, abs(vKind - 1.)) + isBeard;
  sHair = 1. - step(.5, abs(vKind - 2.));
  sGloss = step(2.5, vKind) * (1. - isBeard);
  vec3 q = sPos;
  float pixelSize = length(fwidth(q));
  float detail = 1. - smoothstep(.0012, .006, pixelSize);
  float nearDetail = 1. - smoothstep(.009, .032, pixelSize);
  float height = 0.;

  if (sSkin > .5) {
    // Moteado y variación de tono a tres escalas. El grano se filtra al alejarse.
    float freckles = sNoise(q * 185.);
    float pores = mix(.5, sNoise(q * 570.) * .62 + freckles * .38, detail);
    float blotch = sFbm(q * 17.);
    float sunFlush = smoothstep(.38, .77, blotch);
    diffuseColor.rgb *= vec3(1., 1.015, 1.095) + vec3(.024, -.088, -.112) * sunFlush;
    diffuseColor.rgb *= 1. + (pores - .5) * .12 + (blotch - .5) * .14;
    diffuseColor.rgb *= 1. - smoothstep(.8, .91, freckles) * .22 * detail;
    height = (pores - .5) * .00012;
    sRough = .58 + (pores - .5) * .11;

    // Oclusión del cuello bajo la mandíbula y en el pliegue interior del brazo.
    float neck = exp(-pow(abs(q.y - 1.536) / .037, 2.)) * (1.-smoothstep(.043, .086, abs(q.x)));
    float arm = exp(-pow(abs(abs(q.x)-.188) / .031, 2.)) * exp(-pow(abs(q.y-1.304)/.116, 2.));
    diffuseColor.rgb *= 1. - neck * .27 - arm * .18;

    if(q.y > 1.5) {
      // Deshacer la escala anatómica para muestrear siempre las mismas zonas.
      const vec3 pivot = vec3(${HEAD_PIVOT.join(',')});
      vec3 hq = pivot + (q - pivot) / ${HEAD_SCALE.toFixed(3)};
      float ax = abs(hq.x);
      float face = smoothstep(.035,.095,hq.z);
      vec2 eo = vec2(ax - .035, hq.y - 1.645) / vec2(.023, .013);
      vec2 ck = vec2(ax - .052, hq.y - 1.611) / vec2(.024, .019);
      vec2 ns = vec2(ax, hq.y - 1.596) / vec2(.019, .006);
      float socket = exp(-dot(eo,eo));
      float cheek = exp(-dot(ck,ck));
      float underNose = exp(-dot(ns,ns));
      float sideNose = exp(-pow(abs(ax-.016)/.009,2.)-pow(abs(hq.y-1.619)/.025,2.));
      float underLip = exp(-pow(ax/.019,2.)-pow(abs(hq.y-1.56)/.004,2.));
      float ear = smoothstep(.079,.096,ax) * (1.-smoothstep(.012,.04,abs(hq.z)));
      diffuseColor.rgb *= 1. - face*(socket*.37 + underNose*.33 + sideNose*.16 + underLip*.22);
      diffuseColor.rgb *= 1. + vec3(.063,-.118,-.083)*(face*cheek + ear);
      sRough -= face * (.075 * smoothstep(.11,.132,hq.z)+.027*cheek);

      // La barba crece en mandíbula, patillas y bigote y deja libre el labio.
      if(isBeard > .5) {
        float top = 1.592 - .007 * smoothstep(.012, .038, ax) + .061 * smoothstep(.038, .09, ax);
        float jaw = (1.-smoothstep(top-.009,top+.004,hq.y))*smoothstep(-.02,.024,hq.z);
        vec2 mouth = vec2(ax, hq.y-1.571) / vec2(.026,.012);
        float free = smoothstep(.65,1.3,dot(mouth,mouth));
        float roots = smoothstep(.34,.72,sNoise(q*vec3(1070.,540.,1070.)));
        float growth = jaw * free * (.4 + .48*(roots-.5)*detail);
        diffuseColor.rgb *= 1. - vec3(1.,.92,.81)*growth;
        sRough += growth*.16;
      }
    }
  } else if (sHair > .5) {
    float strand = sNoise(q*vec3(490.,29.,490.));
    float clump = sNoise(q*vec3(98.,28.,98.));
    diffuseColor.rgb *= vec3(1.03,1.,.88) * (1. + (strand-.5)*.8*detail + (clump-.5)*.39*nearDetail);
    height=(strand-.5)*.0004*detail;
    sRough=.8;
  } else if (sGloss > .5) {
    sRough=.34;
    // La sombra del párpado superior da profundidad a la esclerótica.
    float eye = smoothstep(1.609,1.625,q.y) * (1.-smoothstep(1.638,1.65,q.y));
    diffuseColor.rgb *= 1.-eye*.26*smoothstep(1.626,1.635,q.y);
  } else {
    // En el torso la tela se recoge en el talle y en las axilas.
    float seam = abs(q.x);
    float torso = smoothstep(.945,.99,q.y)*(1.-smoothstep(1.42,1.49,q.y));
    float side = smoothstep(.065,.19,seam);
    float belt = 1.-smoothstep(.98,1.22,q.y);
    float wave = sNoise(q*vec3(14.,6.,14.));
    float wrinkle = sNoise(vec3(q.x*10.,q.y*42.+wave*3.+seam*8.,q.z*11.))-.5;
    float stretch = sNoise(vec3(q.x*31.+q.y*7.+wave,q.y*8.,q.z*21.))-.5;
    float fold = mix(stretch,wrinkle,torso) * (.28+torso*(.5*side+.62*belt));
    float crease = max(0.,-.13-fold);
    height=.0038*fold*nearDetail;
    diffuseColor.rgb *= (1.+fold*.24 - crease*.56 - side*.09*torso);
    diffuseColor.rgb *= mix(vec3(1.),vec3(.87,.914,.92),smoothstep(.08,.38,max(vc.r,max(vc.g,vc.b))-min(vc.r,min(vc.g,vc.b))));
  }
`

/** Crea un material PBR por vértice, compartido por los dos niveles de detalle. */
export function personMaterial() {
  const m=cloth(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:0}),
    '1. - step(.5,vKind)',surfaceDetail)
  const base=m.onBeforeCompile
  m.onBeforeCompile=(shader,renderer)=>{
    base(shader,renderer)
    shader.vertexShader='attribute float kind;\nvarying float vKind;\n'+shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = kind;')
    shader.fragmentShader='varying float vKind;\nfloat sSkin=0., sHair=0., sGloss=0., sRough=.7;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(max(.67,roughnessFactor), sRough, sSkin+sHair+sGloss);`)
      .replace('#include <lights_physical_fragment>',`
        {
          // Gradiente de relieve en espacio de vista. El límite elimina
          // destellos en cambios de superficie y en siluetas de pocos píxeles.
          vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition);
          vec3 rx=cross(dy,normal), ry=cross(normal,dx);
          float det=dot(dx,rx);
          vec3 slope=(dFdx(height)*rx+dFdy(height)*ry)*sign(det)/max(1.e-10,abs(det));
          normal=normalize(normal-slope/max(1.,length(slope)*5.));
        }
        #include <lights_physical_fragment>`)
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        reflectedLight.indirectSpecular*=1.-.86*sHair-.85*sGloss-.39*sSkin;
        reflectedLight.directSpecular*=1.-.75*sHair-.46*sGloss-.41*sSkin;
        #if NUM_DIR_LIGHTS > 0
        {
          float nl=dot(normal,directionalLights[0].direction);
          float wrap=max(0.,(nl+.48)/1.48)-max(0.,nl);
          reflectedLight.directDiffuse+=sSkin*wrap*directionalLights[0].color*
            diffuseColor.rgb*vec3(.7,.27,.15)*.29;
        }
        #endif`)
  }
  m.customProgramCacheKey=()=> 'person-v2'
  return m
}
