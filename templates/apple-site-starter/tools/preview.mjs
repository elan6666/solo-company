// Zero-dependency local preview server. Usage: node tools/preview.mjs [port]
import http from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const port = Number(process.argv[2] || process.env.PORT || 42759)

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
}

export function startPreviewServer(listenPort = port) {
  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${listenPort}`)
    let pathname = decodeURIComponent(reqUrl.pathname)
    if (pathname === '/') pathname = '/index.html'
    let filePath = resolve(root, '.' + pathname)
    if (!filePath.startsWith(root)) {
      res.writeHead(403)
      res.end('Forbidden')
      return
    }
    if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
      const htmlAlt = filePath + '.html'
      if (existsSync(htmlAlt)) filePath = htmlAlt
      else filePath = join(root, '404.html')
    }
    const status = filePath.endsWith('404.html') && pathname !== '/404.html' ? 404 : 200
    const mime = MIME[extname(filePath).toLowerCase()] || 'application/octet-stream'
    res.writeHead(status, { 'Content-Type': mime, 'Cache-Control': 'no-store' })
    res.end(readFileSync(filePath))
  })
  return new Promise((resolvePromise, reject) => {
    server.once('error', reject)
    server.listen(listenPort, '127.0.0.1', () => {
      const addr = server.address()
      resolvePromise({ server, url: `http://127.0.0.1:${addr.port}/` })
    })
  })
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startPreviewServer(port)
    .then(({ url }) => console.log(`Preview server running at ${url}`))
    .catch(err => {
      console.error(err.message)
      process.exit(1)
    })
}
