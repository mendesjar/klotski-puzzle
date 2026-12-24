import type { IncomingMessage, ServerResponse } from 'node:http'
import { generate } from '../src/game/solver.ts'
import { createRooms, DuelError } from './rooms.ts'

const MAX_BODY = 512 * 1024

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length
    if (size > MAX_BODY) throw new DuelError(413, 'Pedido grande demais.')
    chunks.push(chunk)
  }
  if (!size) return {}
  try {
    const body: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (body && typeof body === 'object') return body as Record<string, unknown>
  } catch {
    // Cai no erro abaixo.
  }
  throw new DuelError(400, 'Pedido inválido.')
}

/**
 * API dos duelos em /api/duel, no formato de middleware: serve tanto ao Vite
 * (dev e preview) quanto ao servidor de produção.
 */
export function duelApi() {
  const rooms = createRooms(generate)

  async function route(req: IncomingMessage) {
    const [, , , code, action] = new URL(req.url!, 'http://localhost').pathname.split('/')
    const token = req.headers.authorization?.replace(/^Bearer /, '') ?? ''
    if (req.method === 'GET' && code && !action) return rooms.look(code, token)
    if (req.method === 'POST') {
      const body = await readBody(req)
      if (!code) return rooms.create(body.name, body.difficulty)
      if (action === 'join') return rooms.join(code, body.name)
      if (action === 'start') return rooms.start(code, token)
      if (action === 'finish') return rooms.finish(code, token, body.round, body.moves)
      if (action === 'give-up') return rooms.giveUp(code, token, body.round)
      if (action === 'next') return rooms.next(code, token, body.round, body.difficulty)
    }
    throw new DuelError(404, 'Endereço não encontrado.')
  }

  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!/^\/api\/duel(\/|\?|$)/.test(req.url ?? '')) return next()
    let status = 200
    let payload: unknown
    try {
      payload = await route(req)
    } catch (error) {
      if (!(error instanceof DuelError)) console.error(error)
      status = error instanceof DuelError ? error.status : 500
      payload = { error: error instanceof DuelError ? error.message : 'Erro no servidor.' }
    }
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(payload))
  }
}
