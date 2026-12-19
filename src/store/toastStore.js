import { create } from 'zustand'

const TOAST_DURATION_MS = 3000

let hideTimer = null

/** One toast at a time: a newer toast replaces the current one. */
export const useToastStore = create((set) => ({
  toast: null,

  /** @param {{ message: string, action?: { label: string, to: string } }} toast */
  showToast: (toast) => {
    clearTimeout(hideTimer)
    set({ toast: { ...toast, id: Date.now() } })
    hideTimer = setTimeout(() => set({ toast: null }), TOAST_DURATION_MS)
  },

  hideToast: () => {
    clearTimeout(hideTimer)
    set({ toast: null })
  },
}))
