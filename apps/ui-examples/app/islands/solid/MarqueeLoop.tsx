import { createSignal } from 'solid-js'
import { Marquee } from '@hamur/ui-solid/marquee'

export default function MarqueeLoopExample() {
  const [passes, setPasses] = createSignal(0)
  const [done, setDone] = createSignal(false)
  return (
    <div class="stack">
      <Marquee.Root
        class="marquee"
        aria-label="Announcement"
        loopCount={3}
        style={{ width: '340px', 'max-width': '100%' }}
        onLoopComplete={(count) => setPasses(count)}
        onComplete={() => setDone(true)}
        onPlayingChange={(playing) => {
          if (playing && done()) {
            setDone(false)
            setPasses(0)
          }
        }}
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
          <Marquee.Content class="marquee-title">
            Free delivery on every order this weekend
          </Marquee.Content>
        </Marquee.Viewport>
      </Marquee.Root>
      <p class="muted marquee-log">{done() ? 'Done after 3 passes' : `${passes()} of 3 passes`}</p>
    </div>
  )
}
