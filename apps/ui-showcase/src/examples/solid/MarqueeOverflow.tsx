import { createSignal } from 'solid-js'
import { Marquee } from '@hamur/ui-solid/marquee'

const SHORT = 'Blue in Green'
const LONG = 'Piano Concerto No. 2 in C minor, Op. 18: II. Adagio sostenuto'

export default function MarqueeOverflowExample() {
  const [long, setLong] = createSignal(false)
  return (
    <div class="stack">
      <Marquee.Root
        class="marquee"
        aria-label="Now playing"
        overflowOnly
        style={{ width: '280px', 'max-width': '100%' }}
      >
        <Marquee.PlayControl class="button button-square marquee-control">
          <svg class="marquee-icon-pause" width="16" height="16" viewBox="0 0 24 24">
            <rect width="4" height="16" x="14" y="4" rx="1" />
            <rect width="4" height="16" x="6" y="4" rx="1" />
          </svg>
          <svg class="marquee-icon-play" width="16" height="16" viewBox="0 0 24 24">
            <polygon points="6 3 20 12 6 21 6 3" />
          </svg>
        </Marquee.PlayControl>
        <Marquee.Viewport class="marquee-viewport">
          <Marquee.Content class="marquee-title">{long() ? LONG : SHORT}</Marquee.Content>
        </Marquee.Viewport>
      </Marquee.Root>
      <button
        type="button"
        class="button marquee-length"
        aria-pressed={long() ? 'true' : 'false'}
        onClick={() => setLong((current) => !current)}
      >
        Long title
      </button>
    </div>
  )
}
