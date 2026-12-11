import * as React from 'react'
import { Marquee } from '@hamur/ui-react/marquee'

const departures = ['Lisbon 10:20', 'Oslo 10:45', 'Rome 11:05', 'Vienna 11:30', 'Dublin 11:50']

export default function MarqueeReverseExample() {
  const [reverse, setReverse] = React.useState(false)
  return (
    <div className="stack">
      <Marquee.Root
        className="marquee"
        aria-label="Departures"
        reverse={reverse}
        style={{ width: 340, maxWidth: '100%' }}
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
          <Marquee.Content className="marquee-content" render={<ul />}>
            {departures.map((departure) => (
              <li key={departure} className="marquee-departure">
                {departure}
              </li>
            ))}
          </Marquee.Content>
        </Marquee.Viewport>
      </Marquee.Root>
      <button
        type="button"
        className="button marquee-reverse"
        aria-pressed={reverse}
        onClick={() => setReverse((current) => !current)}
      >
        Reverse
      </button>
    </div>
  )
}
