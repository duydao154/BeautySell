import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import * as z from 'zod'
import { canManageShop, ownerClient, runAdminChat, verifyAccessToken } from '@beautysell/ai-core'

// Local stand-in for the Phase 2 `admin-chat` Lambda: same request, same SSE
// response, same auth. Once Lambda is unblocked, the handler body moves over.
//
// POST /chat  Authorization: Bearer <Supabase access token>
// body: { locale: 'en' | 'vi', shopId: uuid, messages: [{ role, text }] }  (last one from the user)
// 403 when the caller neither owns shopId nor is a superuser.
// response: text/event-stream with `data: {"type":"text"|"tool"|"done"|"error", ...}`

const port = Number(process.env.ADMIN_CHAT_PORT ?? 8787)
const allowedOrigins = (process.env.ADMIN_CHAT_ALLOWED_ORIGINS ?? 'http://localhost:5173').split(',')
const MAX_BODY_BYTES = 32 * 1024

const Body = z.object({
  locale: z.enum(['en', 'vi']),
  shopId: z.uuid(),
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().min(1).max(2000) }))
    .min(1)
    .max(10)
    .refine((m) => m.at(-1)?.role === 'user', { message: 'last message must be from the user' }),
})

function cors(req: IncomingMessage, res: ServerResponse) {
  const origin = req.headers.origin
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type')
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  }
}

function sendJson(res: ServerResponse, status: number, body: object) {
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(body))
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  let size = 0
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw new Error('body too large')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

async function handleChat(req: IncomingMessage, res: ServerResponse) {
  const started = Date.now()

  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]
  if (!token) return sendJson(res, 401, { error: 'unauthorized' })
  let userId: string
  try {
    userId = (await verifyAccessToken(token)).userId
  } catch {
    return sendJson(res, 401, { error: 'unauthorized' })
  }

  let body: z.infer<typeof Body>
  try {
    body = Body.parse(await readBody(req))
  } catch {
    return sendJson(res, 400, { error: 'invalid_request' })
  }

  const db = ownerClient(token)
  try {
    if (!(await canManageShop(db, body.shopId))) return sendJson(res, 403, { error: 'forbidden' })
  } catch {
    return sendJson(res, 500, { error: 'internal' })
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  })
  const send = (event: object) => res.write(`data: ${JSON.stringify(event)}\n\n`)

  const abort = new AbortController()
  res.on('close', () => abort.abort())

  try {
    const usage = await runAdminChat({
      db,
      shopId: body.shopId,
      locale: body.locale,
      messages: body.messages,
      onEvent: send,
      signal: abort.signal,
    })
    // One structured log line per request. No message text.
    console.error(JSON.stringify({ msg: 'admin_chat', userId, shopId: body.shopId, ms: Date.now() - started, ...usage }))
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error(JSON.stringify({ msg: 'admin_chat_error', userId, ms: Date.now() - started, error: message }))
    send({ type: 'error', code: /being verified|not available for this account|use case details|AccessDenied/i.test(message) ? 'model_unavailable' : 'chat_failed' })
  } finally {
    res.end()
  }
}

createServer((req, res) => {
  cors(req, res)
  if (req.method === 'OPTIONS') return res.writeHead(204).end()
  if (req.method === 'POST' && req.url === '/chat') {
    handleChat(req, res).catch(() => res.headersSent ? res.end() : sendJson(res, 500, { error: 'internal' }))
    return
  }
  sendJson(res, 404, { error: 'not_found' })
}).listen(port, '127.0.0.1', () => {
  console.error(`admin-chat-dev listening on http://127.0.0.1:${port}/chat`)
})
