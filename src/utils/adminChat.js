import { createCodedError } from '@/i18n/codedError'
import { supabase } from '@/utils/supabaseClient'

const ADMIN_CHAT_URL = import.meta.env.VITE_ADMIN_CHAT_URL

/** @typedef {{ role: 'user' | 'assistant', text: string }} ChatMessage */
/** @typedef {{ type: 'text', text: string } | { type: 'tool', name: string } | { type: 'done' } | { type: 'error', code: string }} ChatEvent */

/**
 * Sends the conversation to the admin chat endpoint and streams its
 * server-sent events to `onEvent`. Throws coded errors (adminAssistant.errors.*).
 *
 * @param {{ locale: 'en' | 'vi', shopId: string, messages: ChatMessage[], onEvent: (event: ChatEvent) => void, signal?: AbortSignal }} options
 */
export async function streamAdminChat({ locale, shopId, messages, onEvent, signal }) {
  if (!ADMIN_CHAT_URL) throw createCodedError('adminAssistant.errors.notConfigured')

  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw createCodedError('adminAssistant.errors.signedOut')

  let response
  try {
    response = await fetch(ADMIN_CHAT_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ locale, shopId, messages }),
      signal,
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw createCodedError('adminAssistant.errors.network')
  }

  if (response.status === 401) throw createCodedError('adminAssistant.errors.signedOut')
  if (response.status === 429) throw createCodedError('adminAssistant.errors.tooMany')
  if (!response.ok || !response.body) throw createCodedError('adminAssistant.errors.failed')

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''

  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += value

    // SSE events are separated by a blank line; each carries one `data:` line.
    let boundary
    while ((boundary = buffer.indexOf('\n\n')) !== -1) {
      const raw = buffer.slice(0, boundary)
      buffer = buffer.slice(boundary + 2)
      const line = raw.split('\n').find((l) => l.startsWith('data: '))
      if (!line) continue

      const event = JSON.parse(line.slice(6))
      if (event.type === 'error') {
        throw createCodedError(
          event.code === 'model_unavailable'
            ? 'adminAssistant.errors.modelUnavailable'
            : 'adminAssistant.errors.failed',
        )
      }
      onEvent(event)
    }
  }
}
