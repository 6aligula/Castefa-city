import {readFileSync, readdirSync, writeFileSync} from 'node:fs'
import {dirname, extname, join, relative, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

// Run after "vite build". Only files from that build belong in the demo.
const root = fileURLToPath(new URL('../', import.meta.url))
const dist = join(root, 'dist')
const read = file => readFileSync(file, 'utf8')
function asset(url, base = dist) {
  const file = url.startsWith('/') ? resolve(dist, '.' + url) : resolve(base, url)
  if (relative(dist, file).startsWith('..')) throw Error('Recurso fuera de dist: ' + url)
  return file
}

const types = {'.woff2':'font/woff2', '.woff':'font/woff', '.svg':'image/svg+xml', '.png':'image/png',
  '.jpg':'image/jpeg', '.hdr':'application/octet-stream', '.mp3':'audio/mpeg'}
function dataUrl(file) {
  const type = types[extname(file)]
  if (!type) throw Error('Formato sin empaquetar: ' + file)
  return 'data:' + type + ';base64,' + readFileSync(file).toString('base64')
}

function inlineCss(file) {
  const css = read(file).replace(/url\((["']?)([^"')]+)\1\)/gi, (original, quote, url) => {
    if (/^(data:|#)/.test(url)) return original
    return 'url("' + dataUrl(asset(url, dirname(file))) + '")'
  })
  return '<style>' + css + '</style>'
}

// The game currently builds as one module. Extra chunks would need inlining too.
let html = read(join(dist, 'index.html'))
if (/rel="modulepreload"/i.test(html)) throw Error('La demo requiere un único módulo de Vite.')
html = html.replace(/<link\b[^>]*href="([^"]+)"[^>]*>/gi, (tag, url) => {
  if (tag.includes('rel="stylesheet"')) return inlineCss(asset(url))
  if (tag.includes('rel="icon"')) return tag.replace(url, dataUrl(asset(url)))
  throw Error('Enlace externo sin empaquetar: ' + url)
})
let hasGame = false
html = html.replace(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/gi, (tag, url) => {
  const code = read(asset(url))
  if (hasGame || !code.includes('offline-geo') || /\bimport\s*\(/.test(code)) {
    throw Error('Ejecuta npm run build con soporte para offline-geo y un único módulo.')
  }
  hasGame = true
  return '<script type="module">\n' + code.replace(/<\/script/gi, '<\\/script') + '\n</script>'
})
if (!hasGame) throw Error('No se encontró el módulo de entrada en dist/index.html.')

const geo = {
  castelldefels: JSON.parse(read(asset('geo/castelldefels.json'))),
  levels: JSON.parse(read(asset('geo/levels.json')))
}
const documents = {
  'geo/creditos.txt': read(asset('geo/creditos.txt')),
  'licencias.txt': read(asset('licencias.txt'))
}

// This function runs inside the final HTML. A Blob lets the credits open in
// their own tab and the map download under its original filename on file://.
function linkDocuments(texts) {
  const urls = new Map()
  for (const link of document.querySelectorAll('a[data-document]')) {
    const path = link.dataset.document
    const json = path.endsWith('.json')
    if (json) link.download = path.split('/').pop()
    if (!urls.has(path)) {
      const contents = json
        ? JSON.stringify(JSON.parse(document.getElementById('offline-geo').textContent)[link.download.slice(0, -5)])
        : texts[path]
      const type = (json ? 'application/json' : 'text/plain') + ';charset=utf-8'
      urls.set(path, URL.createObjectURL(new Blob([contents], {type})))
    }
    link.href = urls.get(path)
  }
}

if (!html.includes('/licencias.txt')) {
  html = html.replace(/<a [^>]*href="\/geo\/creditos\.txt">[^<]*<\/a>/,
    tag => tag + ' · <a target="_blank" rel="noopener" href="/licencias.txt">Licencias</a>')
}
html = html.replace(/href="(?:\.?\/)?(geo\/(?:creditos\.txt|castelldefels\.json|levels\.json)|licencias\.txt)"/g,
  (_, name) => 'data-document="' + name + '"')

// Escape raw-text tags in arbitrary street names and third-party notices.
const embed = value => JSON.stringify(value).replaceAll('<', '\\u003c')
// Photographic textures and skies (media.js reads them from #offline-media).
const media = {}
for (const entry of readdirSync(join(dist, 'media'), {recursive: true, withFileTypes: true})) {
  if (!entry.isFile() || !types[extname(entry.name)]) continue
  const file = join(entry.parentPath, entry.name)
  media[relative(join(dist, 'media'), file).split('\\').join('/')] = dataUrl(file)
}
const extra = '<script id="offline-geo" type="application/json">' + embed(geo) + '</script>\n'
  + '<script id="offline-media" type="application/json">' + embed(media) + '</script>\n'
  + '<script>(' + linkDocuments.toString() + ')(' + embed(documents) + ')</script>\n'
html = html.replace('</body>', () => extra + '</body>')
if (!html.includes('id="offline-geo"')) throw Error('No se pudo insertar la cartografía.')
writeFileSync(join(root, 'Castefa-City.html'), html)
console.log('Castefa-City.html · ' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB')
