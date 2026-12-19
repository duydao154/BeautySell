import { Link } from 'react-router-dom'

/**
 * "Back to …" navigation shown above a page title.
 * Neutral on purpose: the primary colour is kept for the page's main action.
 */
export default function BackButton({ to, children, className = '' }) {
  return (
    <Link to={to} className={`back-button ${className}`.trim()}>
      <svg
        className="back-button__icon"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12.5 15 7.5 10l5-5" />
      </svg>
      <span>{children}</span>
    </Link>
  )
}
