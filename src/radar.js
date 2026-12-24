/**
 * Minimapa y mapa de viaje rápido dibujados en canvas 2D.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar este archivo. Los
 * destinos del mapa los usa scripts/smoke.mjs por su orden.
 */
import { bounds, COURT, courts, nearestCourt, parkCar, plaza, roadWidth, shore, walkZ } from './geography.js'
import { clamp, TAU } from './shapes.js'

const ink = '#0c2e45'
const atlas = { left: bounds.west - 120, right: bounds.east + 120, top: bounds.north - 80, bottom: 200 }

function line(g, points, color, width) {
  g.beginPath()
  for (const [x, z] of points) g.lineTo(x, z)
  g.lineWidth = width
  g.strokeStyle = color
  g.stroke()
}

function dot(g, x, y, radius, color) {
  g.beginPath()
  g.arc(x, y, radius, 0, TAU)
  g.fillStyle = color
  g.fill()
}

// Draw in the same east/south coordinates as the playable street network.
function paint(g, geo, { left, right, top, bottom }, local) {
  const scaleX = g.canvas.width / (right - left), scaleZ = g.canvas.height / (bottom - top)
  g.setTransform(scaleX, 0, 0, scaleZ, -left * scaleX, -top * scaleZ)
  g.lineJoin = g.lineCap = 'round'
  g.fillStyle = '#dddfd4'
  g.fillRect(left, top, right - left, bottom - top)
  const visible = f => f.x + f.w/2 >= left - 8 && f.x - f.w/2 <= right + 8 &&
    f.z + f.d/2 >= top - 8 && f.z - f.d/2 <= bottom + 8
  function fill(features, color) {
    g.fillStyle = color
    for (const f of features) {
      if (!visible(f)) continue
      g.beginPath()
      for (const [x, z] of f.p) g.lineTo(x, z)
      g.fill()
    }
  }
  fill(geo.parks, '#9cc69f')
  fill(geo.pitches, '#87b394')
  fill(geo.water, '#58bdcc')
  fill(geo.plazas || [], '#f6f1db')
  const streets = geo.roads.filter(visible)
  for (const edge of [true, false]) {
    for (const r of streets) {
      const w = roadWidth(r.type)
      if (w < 2 && !local) continue
      line(g, r.p, edge ? '#bcbcaf' : w < 3 ? '#f5f3e8' : '#fffefa', w + (edge ? 1.2 : 0))
    }
  }
  for (const r of geo.rails) {
    if (!visible(r)) continue
    line(g, r.p, '#697882', 2.5)
    g.setLineDash([3, 3])
    line(g, r.p, '#fff', 1.4)
    g.setLineDash([])
  }
  fill(geo.buildings, local ? '#8a9495' : '#a2aaa9')

  if (bottom < 0) return
  const path = [], edge = []
  for (let x = left - 6; x <= right + 12; x += 6) {
    path.push([x, walkZ(x)])
    edge.push([x, shore(x)])
  }
  const sea = g.createLinearGradient(0, 35, 0, 195)
  sea.addColorStop(0, '#67dbd7')
  sea.addColorStop(.38, '#39bbcd')
  sea.addColorStop(1, '#258cb7')
  for (const [pts, color] of [[path, '#ffe4a8'], [edge, sea]]) {
    g.beginPath()
    for (const [x, z] of pts) g.lineTo(x, z)
    g.lineTo(right + 12, 550)
    g.lineTo(left - 6, 550)
    g.fillStyle = color
    g.fill()
  }
  line(g, edge, '#ffffead9', 2)
  line(g, path, '#c5b493', 6)
  line(g, path, '#fff8e4', 4.7)
  if (!local) return
  // Palm trees on the promenade and the four beach courts.
  for (let x = Math.floor(left / 13) * 13; x < right; x += 13) {
    dot(g, x, walkZ(x) - 3.8, 1.9, '#76a583')
  }
  g.strokeStyle = '#c39147'
  g.lineWidth = .55
  for (const {x} of courts) {
    g.strokeRect(x - 8, COURT.z - 4, 16, 8)
    line(g, [[x, COURT.z - 4], [x, COURT.z + 4]], '#bb8544', .75)
  }
}

function player(g, x, y, yaw, radius) {
  g.save()
  g.translate(x, y)
  g.rotate(Math.PI - yaw)
  g.scale(radius, radius)
  g.beginPath()
  g.moveTo(0, -1.05)
  g.lineTo(.79, .84)
  g.lineTo(0, .51)
  g.lineTo(-.79, .84)
  g.closePath()
  g.shadowColor = '#08233dbb'
  g.shadowBlur = radius * .4
  g.lineJoin = 'round'
  g.lineWidth = .36
  g.strokeStyle = '#fff'
  g.stroke()
  g.fillStyle = ink
  g.fill()
  g.restore()
}

function nearby(g, dx, dy, car) {
  const distance = Math.hypot(dx, dy)
  if (distance > 208 || distance < 1) return
  const r = clamp(distance, 57, 178) / distance
  g.save()
  g.translate(dx * r, dy * r)
  g.shadowColor = '#0c263577'
  g.shadowBlur = 7
  dot(g, 0, 0, 26, '#fff')
  g.shadowBlur = 0
  dot(g, 0, 0, 22, car ? '#0660a8' : '#ffde41')
  g.lineWidth = 3
  g.lineJoin = g.lineCap = 'round'
  if (car) {
    g.strokeStyle = '#fff'
    g.stroke(new Path2D('M-14 -1 L-10 -10 H10 L14 -1 V8 H-14 Z M-14 -1 H14 M-9 4 H-6 M6 4 H9 M-10 8 V11 M10 8 V11'))
  } else {
    g.strokeStyle = ink
    g.lineWidth = 2.7
    g.beginPath()
    g.arc(0, 0, 16.4, 0, TAU)
    g.stroke()
    for (let i = 0; i < 3; i++) {
      g.beginPath()
      g.moveTo(0, 0)
      g.quadraticCurveTo(-6, -8, 2, -16)
      g.moveTo(-6, 3)
      g.quadraticCurveTo(-11, -7, -5, -15.5)
      g.stroke()
      g.rotate(TAU / 3)
    }
  }
  g.restore()
}

function destinations(car, driving, yaw, tractor) {
  return [
    ['Vóley', { x: COURT.x + 7, z: COURT.z, yaw: -Math.PI / 2 }],
    ['El Péndulo', { x: -3, z: 20.25, yaw: Math.PI+.04, pitch: .052 }],
    ['Coche', { x: car.x, z: car.z, yaw: driving ? yaw : car.yaw ?? parkCar.yaw, car: true }],
    ['Centro', { x:plaza.x+5, z:plaza.z+4, pitch: -.11, yaw: Math.atan2(258.95 - plaza.x-5, -962.69 - plaza.z-4) }],
    ['Castillo', { x: 307.81, z: -1150.18, yaw: 2.802, pitch: .016 }],
    // Al final, para no cambiar el orden que usa scripts/smoke.mjs.
    ...tractor ? [['Tractor', { x: tractor.x, z: tractor.z, yaw: 0, tractor: true }]] : []
  ]
}

// Try the preferred direction first. The car can be anywhere, including
// next to another destination or the player at the edge of the chart.
function locate(x, y, i, w, h, taken) {
  const start = [Math.PI, 0, -Math.PI/2, Math.PI, 0][i]
  for (const radius of [37, 53, 71]) {
    for (const step of [0, 1, -1, 2, -2, 3, -3, 4]) {
      const a = start + step * Math.PI / 4
      const u = clamp(x + radius * Math.cos(a), 19, w - 19)
      const v = clamp(y + radius * Math.sin(a), 19, h - 19)
      if (taken.every(([X, Y]) => Math.hypot(X - u, Y - v) > 34)) return [u, v]
    }
  }
  return [x, y]
}

/** Crea el minimapa y el mapa de viaje. `travel` recibe el destino elegido. */
export function createRadar(geo, travel) {
  const mini = document.querySelector('#mini').getContext('2d')
  const map = document.querySelector('canvas#map').getContext('2d')
  const pins = document.querySelector('#pins')
  const choices = document.querySelector('#destinations')
  // Only rebuild the local street layer when leaving its padded viewport.
  const tile = document.createElement('canvas')
  tile.width = tile.height = 840
  const tileContext = tile.getContext('2d')
  let center, radius, snapshot
  const last = {}

  function update(pos, yaw, car, driving) {
    const zoom = driving ? 158 : 90
    if (zoom === radius && yaw === last.yaw && pos.x === last.x && pos.z === last.z &&
        car.x === last.carX && car.z === last.carZ) return
    Object.assign(last, { x: pos.x, z: pos.z, carX: car.x, carZ: car.z, yaw })
    if (zoom !== radius || Math.max(Math.abs(pos.x - center.x), Math.abs(pos.z - center.z)) >= zoom - 1) {
      center = { x: pos.x, z: pos.z }
      radius = zoom
      const r = radius * 2
      paint(tileContext, geo, { left: pos.x - r, right: pos.x + r, top: pos.z - r, bottom: pos.z + r }, true)
    }
    const scale = 210 / radius
    mini.setTransform(1, 0, 0, 1, 210, 210)
    mini.drawImage(tile, 210 + (pos.x - center.x)*scale, 210 + (pos.z - center.z)*scale,
      420, 420, -210, -210, 420, 420)
    const near = nearestCourt(pos)
    nearby(mini, (near.x - pos.x)*scale, (near.z - pos.z)*scale, false)
    if (!driving) nearby(mini, (car.x - pos.x)*scale, (car.z - pos.z)*scale, true)
    player(mini, 0, 0, yaw, 25)
  }

  function drawAtlas() {
    const { pos, yaw, stops } = snapshot
    const canvas = map.canvas
    const w = canvas.clientWidth || 680, h = canvas.clientHeight || 459
    const X = x => (x - atlas.left) * w / (atlas.right - atlas.left)
    const Y = z => (z - atlas.top) * h / (atlas.bottom - atlas.top)
    paint(map, geo, atlas, false)
    map.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
    const taken = [[X(pos.x), Y(pos.z)], [w - 22, 22]]
    const markers = stops.map(([, dest], i) => {
      const x = X(dest.x), y = Y(dest.z)
      const [u, v] = locate(x, y, i, w, h, taken)
      taken.push([u, v])
      const pin = pins.children[i]
      pin.style.left = u / w * 100 + '%'
      pin.style.top = v / h * 100 + '%'
      return { x, y, u, v }
    })

    map.textAlign = 'center'
    map.textBaseline = 'middle'
    map.font = '800 ' + clamp(w / 66, 10, 14) + 'px Barlow, sans-serif'
    const labels = []
    function label(name, x, z, water = false) {
      const a = X(x), b = Y(z), margin = map.measureText(name).width / 2 + 5
      if (a < margin || a + margin > w || b < 10 || b > h - 10) return
      if (taken.some(([u, v]) => Math.abs(u - a) < margin + 18 && Math.abs(v - b) < 25)) return
      if (labels.some(([u, v, r]) => Math.abs(u - a) < margin + r && Math.abs(v - b) < 16)) return
      labels.push([a, b, margin])
      map.strokeStyle = water ? '#1686ae' : '#f9f8edee'
      map.lineWidth = water ? 1.5 : 3.5
      map.strokeText(name, a, b)
      map.fillStyle = water ? '#fff' : '#385866'
      map.fillText(name, a, b)
    }
    label('MONTMAR', -234, -729)
    label('CAMPUS UPC', 648, -610)
    label('CAN BOU', 287, -341)
    label('MAR MEDITERRÁNEO', 679, 118, true)
    if (w > 540) {
      label('BELLAMAR', -914, -427)
      label('CENTRE', 435, -962)
      label('Canal Olímpic', 1002, -471)
      label('Parc del Castell', 220, -1240)
      label('Platja de Castelldefels', -707, 113, true)
      label('C-31', 590, -282)
      label('C-32', -542, -147)
    }
    dot(map, w - 22, 22, 13, ink)
    map.fillStyle = 'white'
    map.fillText('N', w - 22, 22)
    for (const { x, y, u, v } of markers) {
      line(map, [[x, y], [u, v]], '#fff', 3.5)
      line(map, [[x, y], [u, v]], ink, 1.6)
      dot(map, x, y, 3, ink)
    }
    player(map, X(pos.x), Y(pos.z), yaw, 11)
  }

  /** tractor: dónde está el tractor de la playa (opcional). */
  function open(pos, yaw, car, driving, tractor) {
    const stops = destinations(car, driving, yaw, tractor)
    snapshot = { pos: { x: pos.x, z: pos.z }, yaw, stops }
    pins.replaceChildren()
    choices.replaceChildren()
    stops.forEach(([name, dest], i) => {
      const pin = document.createElement('button')
      const choice = document.createElement('button')
      const badge = document.createElement('i')
      badge.textContent = pin.textContent = String(i + 1)
      badge.setAttribute('aria-hidden', 'true')
      pin.title = name
      pin.setAttribute('aria-label', 'Viajar a ' + name)
      choice.append(badge, name)
      pin.onclick = choice.onclick = () => travel(dest)
      for (const button of [pin, choice]) {
        button.onfocus = button.onpointerenter = () => {
          pin.style.background = badge.style.background = '#fff'
          choice.style.color = 'var(--yellow)'
        }
        button.onblur = button.onpointerleave = () => {
          pin.style.background = badge.style.background = choice.style.color = ''
        }
      }
      pins.append(pin)
      choices.append(choice)
    })
    drawAtlas()
  }
  new ResizeObserver(() => {
    if (snapshot && map.canvas.clientWidth) drawAtlas()
  }).observe(map.canvas)
  return { update, open }
}
