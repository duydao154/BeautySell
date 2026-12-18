/**
 * Logo of the shop assistant: a chat bubble holding an AI sparkle.
 * Drawn in currentColor, so it takes the text colour of its button.
 */
export default function AssistantIcon({ className = 'h-5 w-5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {/* chat bubble */}
      <path d="M6.5 3.5h11A2.5 2.5 0 0 1 20 6v7.5a2.5 2.5 0 0 1-2.5 2.5h-6.8l-4.2 3.5V16A2.5 2.5 0 0 1 4 13.5V6a2.5 2.5 0 0 1 2.5-2.5Z" />
      {/* main sparkle */}
      <path
        d="M12 5.8c.35 1.9 1.3 2.85 3.2 3.2-1.9.35-2.85 1.3-3.2 3.2-.35-1.9-1.3-2.85-3.2-3.2 1.9-.35 2.85-1.3 3.2-3.2Z"
        fill="currentColor"
        stroke="none"
      />
      {/* small sparkle */}
      <path
        d="M16.6 11.4c.15.8.55 1.2 1.35 1.35-.8.15-1.2.55-1.35 1.35-.15-.8-.55-1.2-1.35-1.35.8-.15 1.2-.55 1.35-1.35Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  )
}
