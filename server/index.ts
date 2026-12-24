import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { duelApi } from './api.ts'

const DIST = fileURLToPath(new URL('../dist', import.meta.url))
const PORT = Number(process.env.PORT ?? 3000)
const TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}

const api = duelApi()

createServer((req, res) => {
  void api(req, res, async () => {
    try {
      const { pathname } = new URL(req.url ?? '/', 'http://localhost')
      const file = join(DIST, decodeURIComponent(pathname === '/' ? '/index.html' : pathname))
      if (!file.startsWith(DIST + sep)) throw new Error('fora da pasta pública')
      const content = await readFile(file)
      res.writeHead(200, {
        'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
        'Cache-Control': pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      })
      res.end(content)
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Não encontrado')
    }
  })
}).listen(PORT, () => console.log(`Klotski em http://localhost:${PORT}`))
