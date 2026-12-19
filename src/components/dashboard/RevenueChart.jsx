import { useState } from 'react'
import { formatPrice } from '@/utils/format'

const WIDTH = 600
const HEIGHT = 200
const TOP_PAD = 6

function niceMax(max) {
  if (max <= 0) return 50
  const step = max > 400 ? 200 : 50
  return Math.ceil(max / step) * step
}

export default function RevenueChart({ buckets, labels, ariaLabel }) {
  const [hover, setHover] = useState(null)
  const max = niceMax(Math.max(...buckets.map((bucket) => bucket.total)))
  const count = buckets.length

  const points = buckets.map((bucket, index) => {
    const x = count === 1 ? WIDTH / 2 : (index / (count - 1)) * WIDTH
    const y = HEIGHT - (bucket.total / max) * (HEIGHT - TOP_PAD)
    return [x, y]
  })
  const line = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const active = hover != null && hover < count ? hover : null
  const activePoint = active == null ? null : points[active]
  const leftPct = (x) => `${((x / WIDTH) * 100).toFixed(2)}%`

  return (
    <div className="revenue-chart">
      <div className="revenue-chart__body">
        <div className="revenue-chart__yaxis" aria-hidden="true">
          <span>{formatPrice(max)}</span>
          <span>{formatPrice(max / 2)}</span>
          <span>{formatPrice(0)}</span>
        </div>
        <div className="revenue-chart__plot" onMouseLeave={() => setHover(null)}>
          <div className="revenue-chart__grid revenue-chart__grid--top" aria-hidden="true" />
          <div className="revenue-chart__grid revenue-chart__grid--mid" aria-hidden="true" />
          <div className="revenue-chart__grid revenue-chart__grid--base" aria-hidden="true" />
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            preserveAspectRatio="none"
            role="img"
            aria-label={ariaLabel}
            className="revenue-chart__svg"
          >
            <polygon points={`${line} ${WIDTH},${HEIGHT} 0,${HEIGHT}`} className="revenue-chart__area" />
            <polyline points={line} className="revenue-chart__line" vectorEffect="non-scaling-stroke" />
            {activePoint && (
              <line
                x1={activePoint[0]}
                x2={activePoint[0]}
                y1="0"
                y2={HEIGHT}
                className="revenue-chart__crosshair"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>
          {activePoint && (
            <span
              className="revenue-chart__dot"
              aria-hidden="true"
              style={{ left: leftPct(activePoint[0]), top: `${((activePoint[1] / HEIGHT) * 100).toFixed(2)}%` }}
            />
          )}
          <div className="revenue-chart__hits">
            {buckets.map((bucket, index) => (
              <div
                key={bucket.start.getTime()}
                className="revenue-chart__hit"
                tabIndex={0}
                aria-label={`${labels[index]}: ${formatPrice(bucket.total)}`}
                onMouseEnter={() => setHover(index)}
                onFocus={() => setHover(index)}
                onBlur={() => setHover(null)}
              />
            ))}
          </div>
          {activePoint && (
            <div
              className="revenue-chart__tooltip"
              style={{ left: `${Math.min(92, Math.max(8, (activePoint[0] / WIDTH) * 100)).toFixed(2)}%` }}
            >
              <div className="revenue-chart__tooltip-label">{labels[active]}</div>
              <div className="revenue-chart__tooltip-value">{formatPrice(buckets[active].total)}</div>
            </div>
          )}
        </div>
      </div>
      <div className="revenue-chart__xaxis" aria-hidden="true">
        <span>{labels[0]}</span>
        <span>{labels[Math.floor((count - 1) / 2)]}</span>
        <span>{labels[count - 1]}</span>
      </div>
    </div>
  )
}
