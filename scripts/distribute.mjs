import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { Resvg } from '@resvg/resvg-js'
import { zipSync, unzipSync } from 'fflate'
const read = (path) => readFileSync(path, 'utf8')
const html = read('dist/index.html')
const routes = JSON.parse(read('src/features/routes.json'))
const origin = 'https://type.sush.dev/'
const pages = ['/']
for (const [key, [title]] of Object.entries(routes)) {
  const url = origin + key + '/'
  const description =
    title + ' in your browser. Try an editable example, preview the result and copy it locally.'
  const page = html
    .replace(/<title>.*?<\/title>/, '<title>' + title + ' · type</title>')
    .replaceAll(origin + '"', url + '"')
    .replace(/(name="description"\s+content=")[^"]+/, '$1' + description)
    .replace('property="og:title" content="type"', 'property="og:title" content="' + title + '"')
    .replace(/(property="og:description" content=")[^"]+/, '$1' + description)
  mkdirSync('dist/' + key, { recursive: true })
  writeFileSync('dist/' + key + '/index.html', page)
  pages.push('/' + key + '/')
}
writeFileSync(
  'dist/sitemap.xml',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    pages.map((path) => '<url><loc>' + origin + path.slice(1) + '</loc></url>').join('') +
    '</urlset>',
)
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="13" fill="#2563eb"/><path fill="white" d="M25 13h9v10h12v8H34v10q0 4 5 4h7v8H36q-11 0-11-11V31h-7v-8h7z"/></svg>'
for (const size of [128, 192, 512])
  writeFileSync(
    'dist/icon-' + size + '.png',
    new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng(),
  )
const assets = readdirSync('dist/assets').map((f) => '/assets/' + f)
const urls = [...pages, ...assets, '/icon-192.png', '/icon-512.png', '/favicon.svg', '/site.webmanifest']
const hash = createHash('sha256')
for (const url of urls) hash.update(readFileSync('dist' + url + (url.endsWith('/') ? 'index.html' : '')))
const sw = read('scripts/offline.js')
writeFileSync(
  'dist/sw.js',
  'const version="type-' +
    hash.update(sw).digest('hex').slice(0, 16) +
    '",urls=' +
    JSON.stringify(urls) +
    ';\n' +
    sw,
)
if (process.argv.includes('--extension')) {
  const files = {}
  const add = (name, text) => {
    files[name] = Buffer.from(text)
  }
  for (const url of [...assets, '/icon-128.png', '/favicon.svg'])
    add(url.slice(1), readFileSync('dist' + url))
  add(
    'index.html',
    html
      .replace(/<script>([\s\S]*?)<\/script>/, (_, js) => {
        add('theme.js', js)
        return '<script src="theme.js"></script>'
      })
      .replace(/<link rel="manifest"[^>]*>/, ''),
  )
  add(
    'launch.js',
    "chrome.action.onClicked.addListener(()=>chrome.tabs.create({url:chrome.runtime.getURL('index.html')}))",
  )
  add(
    'manifest.json',
    JSON.stringify({
      manifest_version: 3,
      name: 'type · local scratchpad',
      version: JSON.parse(read('package.json')).version,
      action: { default_title: 'Open type' },
      icons: { 128: 'icon-128.png' },
      background: { service_worker: 'launch.js' },
    }),
  )
  const zip = zipSync(files)
  if (!unzipSync(zip)['theme.js']) throw Error('extension requires external theme script')
  mkdirSync('artifacts', { recursive: true })
  writeFileSync('artifacts/type-extension.zip', zip)
}
