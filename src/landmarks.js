/**
 * Monumentos del centro: Santa Maria, el Ayuntamiento y el castillo.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Cada
 * edificio cita su fuente; vuelve a consultarla antes de cambiarlo. Los
 * lugares nuevos van en src/places/.
 */
import { masonry } from './surfaces.js'
import { Group } from 'three'
import { Batch, label, random, TAU } from './shapes.js'

// Each plan is in local metres. The three footprints and façade orientations
// follow OSM ways 350278938, 719044028 and 222860555 after map projection.
const { sin, cos, PI } = Math
const iron = 0x28373a, recess = 0x273337, wood = 0x72442d, bronze = 0xad7e3d
const sandstone = 0xd5b18a, limestone = 0xecd4ac, ivory = 0xffefcf, roof = 0xbe6444

function disc(b, tint, x, y, z, r, depth = .06, sides = 24) {
  b.cyl(tint, x, y, z, r, depth, r, sides, 0, PI/2)
}

// Portal with a recessed centre, voussoirs and piers. Width and height
// measure the opening, excluding its stone surround.
function arch(b, x, base, z, w, h, border, stone, inner = recess) {
  const r = w / 2, spring = base + h - r, n = w > 1 ? 13 : 7
  if (inner) b.box(inner, x, (base + spring)/2, z, w, spring - base, .055)
  for (const s of [-1, 1]) {
    b.box(stone, x + s*(r + border/2), (base + spring)/2, z + .037, border, spring - base, .13)
    b.box(stone, x + s*(r + border/2), spring, z + .05, border*1.45, border*.61, .15)
  }
  const point = (a, radius, depth) => [x + cos(a)*radius, spring + sin(a)*radius, z + depth]
  for (let i = 0; i < n; i++) {
    const a = i * PI/n, end = (i+1)*PI/n, outer = r + border
    if (inner) b.face(inner, [x, spring, z+.028], point(a,r,.028), point(end,r,.028))
    const front = .099 + (i % 2)*.012
    b.face(stone, point(a,r,front), point(a,outer,front), point(end,outer,front), point(end,r,front))
    b.face(stone, point(a,r,0), point(end,r,0), point(end,r,front), point(a,r,front))
    b.face(stone, point(a,outer,0), point(a,outer,front), point(end,outer,front), point(end,outer,0))
  }
}

function door(b, x, z, width) {
  arch(b, x, .13, z, width, 3.46, .22, limestone, wood)
  b.box(0x57321e, x, 1.65, z+.05, .035, 3.04, .046)
  for (const s of [-1, 1]) {
    for (const y of [.57, 2.26]) {
      b.box(iron, x+s*width*.33, y, z+.069, width*.33, .058, .042)
      for (let i=0; i<3; i++) disc(b, bronze, x+s*width*(.23+i*.1), y, z+.101, .025, .02, 6)
    }
    disc(b, bronze, x + s*.154, 1.24, z+.084, .081, .085, 8)
  }
  b.box(sandstone, x, .085, z+.17, width+.56, .17, .46)
}

function merlons(b, color, x, y, z, w, d, count, h=.68) {
  for (let i = 0; i < count; i++) {
    const u = i/(count-1)-.5
    b.box(color, x+w*u, y+h/2, z+d*u, w ? w/count*.54 : .4, h, d ? d/count*.54 : .4)
  }
}

function gable(b, x, y, z, w, d, rise, wall) {
  for (const s of [-1,1]) {
    b.face(wall, [x-w/2,y,z+s*d/2], [x+w/2,y,z+s*d/2], [x,y+rise,z+s*d/2])
    b.box(roof, x+s*w/4, y+rise/2, z, Math.hypot(w/2,rise)+.24, .18, d+.28, 0, 0,
      -s*Math.atan2(rise,w/2))
  }
  b.pole(0xe18250,[x,y+rise+.08,z-d/2-.16],[x,y+rise+.08,z+d/2+.16],.11)
}

function flag(b, x, y, z, height, stripes, w) {
  b.cyl(iron, x, y+height/2, z, .043, height)
  b.oval(bronze, x, y+height, z, .089, .089, .089)
  for (let i=0; i<stripes.length; i++) {
    const point = (u, v) => [x+u*w, y+height-.16-(v/stripes.length)*w*.67-.14*u, z+.14*sin(TAU*u)]
    for (let j=0; j<5; j++) b.face(stripes[i], point(j/5,i),point(j/5,i+1),point((j+1)/5,i+1),point((j+1)/5,i))
  }
}
const red = 0xc72d30, gold = 0xffbc22
const senyera = [gold, red, gold, red, gold, red, gold, red, gold]

function church({ b, group, block }) {
  // Santa Maria's triple apse, layered archivolts and two-bell steel frame.
  // https://campaners.com/php/campanar.php?numer=6780
  const stone = 0xc59c76, light = 0xe7c197
  block(0, .35, 10.1, 13.65, 10.6)
  block(0, -7.76, 4.6, 4.6, 7.5)
  b.box(stone, 0, 3.49, .15, 10, 6.98, 13.18)
  b.box(sandstone, 0, 5, .15, 5.84, 10, 13.36)
  gable(b, 0, 9.84, .15, 5.96, 13.6, 1.35, sandstone)
  b.box(stone, 0, 5.69, 6.94, 6.5, 11.38, .52)
  b.box(light, 0, 5.04, 7.232, 6.55, .16, .32)
  for (let i=-11; i<=11; i++) b.box(light, i*.276, 4.892, 7.23, .125, .183, .203)
  for (const s of [-1,1]) {
    b.box(roof, s*3.94, 7.45, .05, 2.6,.18,13.07,0,0,-s*.44)
    b.box(stone, s*4.04, 4.16, 6.54, 2.03, 8.32, .59)
    merlons(b, stone, s*4.12, 8.32, 6.62, 1.56, 0, 4,.49)
    for (const y of [2.28,5.51]) arch(b,s*4.12,y,6.854,.46,1.48,.13,light)
    for (let i=-2; i<=2; i++) {
      b.box(sandstone, s*5.05,3.54,i*2.52, .35,7.08,.38)
      b.box(recess, s*5.004,4.52,i*2.52-1.1,.066,2.1,.61)
    }
    b.box(light, s*3.03, 5.78, 7.199, .37,11.56,.31)
    b.box(light, s*3.03, 11.885, 7.112, .42,.97,.45)
    b.cyl(light,s*3.03,12.676,7.112,.353,.645,0,4,PI/4)
    for (let i=0;i<3;i++) {
      const x = s*(1.281+i*.24)
      b.cyl(light,x,1.333,7.361,.115,2.363)
      for (const y of [.358,2.486]) b.box(limestone,x,y,7.372,.27,.25,.3)
    }
  }
  for (const [x,r,h] of [[-3.57,1.68,6.11],[3.57,1.68,6.11],[0,2.61,8.44]]) {
    const z = x ? -5.863 : -7.385
    b.cyl(stone,x,h/2,z,r,h,r,14)
    b.cyl(light,x,h,z,r+.1,.22,r+.1,14)
    b.cyl(roof,x,h+.697,z,r+.16,1.24,0,14)
  }
  door(b,0,7.262,2.2)
  arch(b,0,.146,7.255,2.81,3.767,.18,light,null)
  arch(b,0,.146,7.248,3.272,3.998,.18,limestone,null)
  arch(b,0,.146,7.241,3.745,4.234,.156,light,null)
  for (let i=-1; i<=1; i++) {
    const x = i*1.48
    arch(b,x,5.49,7.227,1.13,3.274,.154,light)
    b.box(0x33515a,x,6.805,7.263,.84,2.418,.025)
    b.box(iron,x,6.825,7.289,.046,2.638,.02)
    b.box(iron,x,6.825,7.289,1.059,.063,.021)
  }
  for (let i=-1.5;i<=1.5;i++) b.cyl(limestone,i*1.48,6.81,7.372,.114,2.664)
  b.box(light,0,9.52,7.19,6.266,.15,.41)
  for(let i=-5;i<=5;i++) arch(b,i*.489,9.816,7.21,.34,.678,.076,light,0x936b52)
  b.box(light,0,11.198,7.12,6.622,.248,.68)
  for (const x of [-1.48,0,1.48]) b.box(iron,x,13.23,6.76,.141,3.8,.135)
  for (const y of [11.77,12.8,14.33,15.08]) b.box(iron,0,y,6.76,3.11,.139,.135)
  b.box(iron,0,16.08,6.76,.13,2.37,.135)
  b.box(iron,0,16.47,6.76,1.43,.14,.135)
  for (const s of [-1,1]) {
    const x=.74*s
    b.box(wood,x,14.115,6.76,.69,.27,.31)
    b.cyl(bronze,x,13.6,6.76,.432,.835,.154,10)
    b.cyl(bronze,x,13.178,6.76,.501,.133,.436,10)
    b.oval(iron,x,13.087,6.76,.112,.156,.112)
  }
  label(group,'SANTA MARIA',2.352,1.821,7.31,1.02,.224,0,ivory,'#645248')
}

function townHall({ b, group, block }) {
  // https://www.castelldefels.org/es/actualidad/el-castell/noticias/castelldefels-celebra-la-diada-de-sant-jordi
  const blush = 0xe69780, frame = 0xfce6c8, shutter = 0x315e51
  block(0,0,12.2,11,11.4)
  block(0,5.964,7.56,1.18,13.3)
  b.box(blush,0,5.485,0,12.1,10.97,10.94)
  b.box(blush,0,5.87,5.798,7.484,11.74,1.31)
  b.box(frame,0,.48,0,12.18,.96,11.04)
  for(const [y,h] of [[3.842,.23],[7.544,.13],[10.938,.27]]) {
    b.box(frame,0,y,0,12.5,h,11.215)
    b.box(frame,0,y,5.87,7.81,h,1.492)
  }
  for(const x of [-5.832,-3.563,3.563,5.832]) {
    b.box(frame,x,5.541,Math.abs(x)>5?5.461:6.444,.267,10.96,.204)
  }
  for(const s of [-1,1]) {
    for(const y of [2,5.84,9.273]) for(let i=-2; i<=2; i++) {
      b.box(frame,s*6.047,y,i*2.08,.136,2.31,1.39)
      b.box(shutter,s*6.125,y,i*2.08,.068,2.08,1.15)
    }
    for(const y of [2,5.84,9.273]) {
      for(let i=-2; i<=2; i++) {
        const centre = Math.abs(i)<2
        if(centre && y===2 && s>0) continue
        const x=i*2.39,z=s>0 && centre?6.466:s*5.49
        const h=centre && y===5.84?2.846:2.144
        b.box(frame,x,y,z,1.483,h+.21,.185)
        b.box(0x2d4d52,x,y,z+.093*s,1.22,h,.061)
        b.box(frame,x,y,z+.135*s,.071,h,.051)
        b.box(frame,x,y+.31,z+.135*s,1.193,.055,.051)
        for(const side of [-1,1]) {
          b.box(shutter,x+side*.79,y,z+.158*s,.284,h,.123)
        }
        b.box(ivory,x,y-h/2,z+.076*s,1.581,.094,.36)
      }
    }
  }
  for (const x of [-2.349,0,2.349]) {
    arch(b,x,.15,6.501,1.972,3.287,.195,frame)
    b.box(0x73594b,x,1.314,6.542,1.77,2.241,.065)
    b.box(0x284451,x,1.83,6.582,1.573,.991,.027)
    b.box(iron,x,1.319,6.622,.06,2.336,.042)
  }
  b.box(frame,0,4.244,6.997,7.6,.251,1.385)
  for (const y of [4.464,5.314]) b.box(iron,0,y,7.601,7.467,.069,.069)
  for(let j=-18;j<=18;j++) b.box(iron,j*.205,4.894,7.601,.037,.86,.04)
  for(const s of [-1,1]) {
    b.box(iron,3.659*s,5.314,7,.056,.069,1.193)
    for(let i=0;i<6;i++) b.box(iron,3.659*s,4.894,6.601+i*.18,.047,.861,.048)
  }
  b.box(blush,0,11.698,5.872,3.429,2.732,1.264)
  b.box(frame,0,13.015,5.91,3.775,.24,1.634)
  disc(b,frame,0,11.98,6.568,.944,.197)
  disc(b,iron,0,11.98,6.685,.768)
  disc(b,ivory,0,11.98,6.727,.706)
  for(let i=0;i<12;i++){
    const a=i*TAU/12
    b.box(iron,.589*sin(a),11.98+.589*cos(a),6.772,.034,.105,.043,0,0,-a)
  }
  for(const [a,len] of [[-1.056,.38],[.988,.516]]) {
    b.pole(iron,[0,11.98,6.81],[len*sin(a),11.98+len*cos(a),6.81],.036)
  }
  flag(b,-2.671,11.173,5.717,3.91,[0x234d93],1.385)
  flag(b,-.326,13.038,5.717,2.719,[red,gold,gold,red],1.385)
  flag(b,2.026,11.173,5.717,3.91,senyera,1.385)
  label(group,'AJUNTAMENT DE CASTELLDEFELS',0,3.831,6.658,5.487,.452,0,'#44483c','#fce6c8')
}

function castle({ b, group, block }) {
  // https://patrimoni.gencat.cat/ca/coleccio/castell-de-castelldefels
  // The fortified sandstone wing, lighter keep and adjoining chapel have
  // separate colliders. Their offset leaves the western court accessible.
  const russet = 0xb6654c, brick = 0x9e543e, honey = 0xe7be8e
  const rng = random(350278938)
  const fort = (x,z,w,d,h,tint,trim) => {
    block(x,z,w,d,h+.8)
    b.box(tint,x,h/2,z,w,h,d)
    b.box(trim,x,.377,z,w+.14,.77,d+.14)
    b.box(trim,x,h-.548,z,w+.17,.171,d+.17)
    b.box(trim,x,h-.024,z,w+.23,.161,d+.23)
    for (const s of [-1,1]) {
      merlons(b,tint,x,h,z+s*(d/2-.157),w-.52,0,Math.round(w/1.26)+1,.84)
      merlons(b,tint,x+s*(w/2-.157),h,z,0,d-.61,Math.round(d/1.26)+1,.84)
      for (let i=0; i<Math.floor(w*h*.55); i++) {
        const a=x-w/2+.5+rng()*(w-1),y=1+Math.floor((h-2)*rng()/.32)*.32
        const c = rng()<.5 ? trim : tint
        b.face(c,[a-.29,y,z+s*(d/2+.009)],[a+.29,y,z+s*(d/2+.009)],
          [a+.29,y+.269,z+s*(d/2+.009)],[a-.29,y+.269,z+s*(d/2+.009)])
      }
      for (let i=1;i<d/2.5;i++) {
        b.box(recess,x+s*w/2,h-2.21,z-d/2+i*2.39,.068,1.052,.199)
      }
    }
  }

  fort(-2.01,5.08,12.41,9.3,11.38,russet,brick)
  fort(-1.8,-4.686,13.4,10.664,14.515,honey,sandstone)
  fort(-3.946,-5.168,5.507,5.268,18.19,limestone,honey)
  fort(-9.081,.825,2.273,3.567,10.051,russet,brick)
  fort(9.354,-9.873,9.707,5.642,9.33,honey,sandstone)
  // Narrow link to the round bastion on the western edge.
  fort(-10.458,9.813,5.136,1.444,6.476,russet,brick)
  const tx=-13.24,tz=9.36
  block(tx,tz,4.27,4.27,13.82)
  b.cyl(russet,tx,6.433,tz,2.428,12.866,2.245,20)
  for(const y of [.65,11.875,12.733]) b.cyl(brick,tx,y,tz,y<1?2.492:2.398,.281,undefined,20)
  for(let i=0;i<12;i++){
    const a=TAU*i/12
    b.box(russet,tx+2.057*sin(a),13.305,tz+2.057*cos(a),.652,.916,.464,a)
    b.box(brick,tx+2.277*sin(a),12.28,tz+2.277*cos(a),.4,.62,.22,a)
    if(i%2===0) {
      for (const [y,r] of [[6.51,2.327],[10.539,2.287]]) {
        b.box(recess,tx+r*sin(a),y,tz+r*cos(a),.181,1.057,.085,a)
      }
    }
  }
  for(const x of [-6.171,-2.047,2.027]) {
    for(const s of [-1,1]) arch(b,x+s*.384,6.011,9.753,.62,1.932,.096,sandstone)
    b.box(sandstone,x,5.992,9.801,1.927,.132,.276)
    b.box(recess,x,9.726,9.742,.236,.997,.08)
  }
  for(const x of [-7,-4,0,3]) b.box(recess,x,12.44,-10.04,.317,1.541,.065)
  for(const x of [-5.278,-4.03,-2.782]) arch(b,x,15.427,-2.52,.62,1.55,.125,sandstone)
  for(const x of [-.61,1.402,3.303]) arch(b,x,12.017,.672,.698,1.453,.138,limestone)
  for(const x of [6.712,9.358,12.007]) arch(b,x,4.071,-7.026,.96,2.45,.142,limestone)
  flag(b,-3.97,18.14,-5.168,5.15,senyera,2.934)
  door(b,-2.041,9.776,2.425)
  label(group,'CASTELL DE CASTELLDEFELS',1.913,1.905,9.81,2.971,.453,0,'#fceccb','#573b39')
  // Romanesque chapel to the east, with a round apse and low tiled roof.
  block(9.74,-.322,10.71,7.88,8.865)
  block(15.96,2.246,3.89,6.68,6.232,-.82)
  b.box(sandstone,9.74,4.303,-.322,10.71,8.606,7.88)
  gable(b,9.74,8.606,-.322,10.71,7.88,1.973,sandstone)
  disc(b,limestone,9.74,7.666,3.671,.826,.136)
  disc(b,recess,9.74,7.666,3.76,.623)
  for(const x of [6.362,8.614,10.865,13.118]) arch(b,x,3.248,3.636,.736,2.564,.184,limestone)
  b.box(honey,15.96,3.116,2.246,3.89,6.232,6.68,-.82)
  b.box(roof,15.96,6.254,2.246,4.084,.247,6.86,-.82)
  b.cyl(honey,11.624,3.45,-4.109,2.256,6.9,2.256,12)
  b.cyl(roof,11.624,7.701,-4.109,2.472,1.613,0,12)
}

/** Coloca los monumentos del centro y registra sus colisiones. */
export function addLandmarks(scene, solids) {
  function place(name, x, z, angle, build) {
    const group = new Group(), b = new Batch()
    group.name = name
    group.position.set(x,0,z)
    group.rotation.y = angle
    const block = (u,v,w,d,h,turn=0) => {
      solids.box(x + u*cos(angle) + v*sin(angle), z - u*sin(angle) + v*cos(angle), w,d,angle+turn,h)
    }
    build({ b, group, block })
    // Piedra de los muros históricos. Referencias de Campaners y Patrimoni
    // citadas arriba, consultadas el 19/12/2026. Se conserva el plano OSM.
    b.mesh(group,build===townHall ? undefined : masonry())
    scene.add(group)
  }
  place('Castell de Castelldefels',323,-1187,-.34,castle)
  place('Santa Maria de Castelldefels',254,-968,.75,church)
  place('Ajuntament de Castelldefels',250,-926,2.5,townHall)
}
