import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import AssistantIcon from '@/components/admin/AssistantIcon'
import { useShop } from '@/hooks/useShop'
import { useI18n } from '@/i18n/useI18n'
import { useAdminChatStore } from '@/store/adminChatStore'

// Order references are 8 uppercase hex characters (see create_order).
const ORDER_REFERENCE = /\b([0-9A-F]{8})\b/g

/** Turns order references in an answer into links to the orders page. */
function withOrderLinks(text) {
  const parts = text.split(ORDER_REFERENCE)
  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <Link key={index} to="/admin/orders" className="font-mono underline">
        {part}
      </Link>
    ) : (
      part
    ),
  )
}

export default function AdminAssistant() {
  const { t, locale, mapError } = useI18n()
  const { messages, streaming, activeTool, error, send, stop, reset } = useAdminChatStore()
  const { shopId } = useShop()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const listRef = useRef(null)

  // A superuser switched shop: the old conversation was about another shop.
  useEffect(() => reset, [shopId, reset])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [messages, activeTool])

  function handleSubmit(event) {
    event.preventDefault()
    if (!draft.trim() || streaming) return
    send(draft, locale, shopId)
    setDraft('')
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('adminAssistant.open')}
        title={t('adminAssistant.open')}
        className="btn btn-primary fixed right-6 bottom-6 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full! p-0! shadow-lg"
      >
        <AssistantIcon className="h-7 w-7" />
      </button>
    )
  }

  return (
    <aside
      aria-label={t('adminAssistant.title')}
      className="card fixed right-4 bottom-4 z-40 flex h-[min(36rem,calc(100vh-2rem))] w-[min(26rem,calc(100vw-2rem))] flex-col"
    >
      <header className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <span className="text-[var(--color-primary)]">
            <AssistantIcon />
          </span>
          {t('adminAssistant.title')}
        </h2>
        <div className="flex gap-2">
          {messages.length > 0 && (
            <button type="button" onClick={reset} className="btn btn-outline text-xs">
              {t('adminAssistant.newChat')}
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={t('adminAssistant.close')}
            className="btn btn-outline text-xs"
          >
            ✕
          </button>
        </div>
      </header>

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3 text-sm">
        {messages.length === 0 && (
          <div className="space-y-2 text-muted">
            <p>{t('adminAssistant.intro')}</p>
            <ul className="space-y-1">
              {['lowStock', 'expiring', 'bestSellers'].map((key) => (
                <li key={key}>
                  <button
                    type="button"
                    onClick={() => send(t(`adminAssistant.examples.${key}`), locale, shopId)}
                    className="text-left underline"
                  >
                    {t(`adminAssistant.examples.${key}`)}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {messages.map((message, index) => (
          <div
            key={index}
            className={
              message.role === 'user'
                ? 'ml-8 rounded-[var(--radius-sm)] bg-[var(--color-bg)] px-3 py-2'
                : 'mr-4 whitespace-pre-wrap'
            }
          >
            {message.role === 'assistant' ? withOrderLinks(message.text) : message.text}
          </div>
        ))}

        {streaming && (
          <p className="text-xs text-muted" aria-live="polite">
            {activeTool ? t(`adminAssistant.tools.${activeTool}`) : t('adminAssistant.thinking')}
          </p>
        )}

        {error && (
          <div role="alert" className="alert-error">
            {mapError(error)}
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="border-t border-[var(--color-border)] px-4 py-3">
        <div className="flex gap-2">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t('adminAssistant.placeholder')}
            maxLength={2000}
            className="input flex-1"
            aria-label={t('adminAssistant.placeholder')}
          />
          {streaming ? (
            <button type="button" onClick={stop} className="btn btn-outline">
              {t('adminAssistant.stop')}
            </button>
          ) : (
            <button type="submit" disabled={!draft.trim()} className="btn btn-primary">
              {t('adminAssistant.send')}
            </button>
          )}
        </div>
        <p className="mt-2 text-xs text-muted">{t('adminAssistant.disclaimer')}</p>
      </form>
    </aside>
  )
}
