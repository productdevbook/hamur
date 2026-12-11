import * as React from 'react'
import { Marquee } from '@hamur/ui-react/marquee'

const SHORT = 'Blue in Green'
const LONG = 'Piano Concerto No. 2 in C minor, Op. 18: II. Adagio sostenuto'

export default function MarqueeOverflowExample() {
  const [long, setLong] = React.useState(false)
  return (
    <div className="stack">
      <Marquee.Root
        className="marquee"
        aria-label="Now playing"
        overflowOnly
        style={{ width: 280, maxWidth: '100%' }}
      >
        <Marquee.PlayControl className="button button-square marquee-control">
          <svg className="marquee-icon-pause" width="16" height="16" viewBox="0 0 24 24">
            <rect width="4" height="16" x="14" y="4" rx="1" />
            <rect width="4" height="16" x="6" y="4" rx="1" />
          </svg>
          <svg className="marquee-icon-play" width="16" height="16" viewBox="0 0 24 24">
            <polygon points="6 3 20 12 6 21 6 3" />
          </svg>
        </Marquee.PlayControl>
        <Marquee.Viewport className="marquee-viewport">
          <Marquee.Content className="marquee-title">{long ? LONG : SHORT}</Marquee.Content>
        </Marquee.Viewport>
      </Marquee.Root>
      <button
        type="button"
        className="button marquee-length"
        aria-pressed={long}
        onClick={() => setLong((current) => !current)}
      >
        Long title
      </button>
    </div>
  )
}
