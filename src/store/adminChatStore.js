import { create } from 'zustand'
import { streamAdminChat } from '@/utils/adminChat'

const MAX_HISTORY = 10

/** In-memory only: the admin conversation is gone after a reload. */
export const useAdminChatStore = create((set, get) => ({
  /** @type {{ role: 'user' | 'assistant', text: string }[]} */
  messages: [],
  streaming: false,
  /** Name of the tool the assistant is running right now, if any. */
  activeTool: null,
  /** @type {Error | null} */
  error: null,
  /** @type {AbortController | null} */
  controller: null,

  /**
   * @param {string} text
   * @param {'en' | 'vi'} locale
   * @param {string} shopId shop the questions are about
   */
  send: async (text, locale, shopId) => {
    const question = text.trim()
    if (!question || get().streaming) return

    const history = [...get().messages, { role: 'user', text: question }]
    const controller = new AbortController()
    set({
      messages: [...history, { role: 'assistant', text: '' }],
      streaming: true,
      activeTool: null,
      error: null,
      controller,
    })

    const appendText = (chunk) =>
      set((state) => {
        const messages = [...state.messages]
        const last = messages.at(-1)
        messages[messages.length - 1] = { ...last, text: last.text + chunk }
        return { messages, activeTool: null }
      })

    try {
      await streamAdminChat({
        locale,
        shopId,
        messages: history.slice(-MAX_HISTORY),
        signal: controller.signal,
        onEvent: (event) => {
          if (event.type === 'text') appendText(event.text)
          if (event.type === 'tool') set({ activeTool: event.name })
        },
      })
    } catch (error) {
      if (error.name !== 'AbortError') set({ error })
    } finally {
      set((state) => {
        // Drop an assistant bubble that never received text.
        const messages =
          state.messages.at(-1)?.role === 'assistant' && !state.messages.at(-1).text
            ? state.messages.slice(0, -1)
            : state.messages
        return { messages, streaming: false, activeTool: null, controller: null }
      })
    }
  },

  stop: () => get().controller?.abort(),

  reset: () => {
    get().controller?.abort()
    set({ messages: [], streaming: false, activeTool: null, error: null, controller: null })
  },
}))
