import * as React from 'react'
import { Marquee } from '@hamur/ui-react/marquee'

export default function MarqueeLoopExample() {
  const [passes, setPasses] = React.useState(0)
  const [done, setDone] = React.useState(false)
  return (
    <div className="stack">
      <Marquee.Root
        className="marquee"
        aria-label="Announcement"
        loopCount={3}
        style={{ width: 340, maxWidth: '100%' }}
        onLoopComplete={setPasses}
        onComplete={() => setDone(true)}
        onPlayingChange={(playing) => {
          if (playing && done) {
            setDone(false)
            setPasses(0)
          }
        }}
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
          <Marquee.Content className="marquee-title">
            Free delivery on every order this weekend
          </Marquee.Content>
        </Marquee.Viewport>
      </Marquee.Root>
      <p className="muted marquee-log">{done ? 'Done after 3 passes' : `${passes} of 3 passes`}</p>
    </div>
  )
}
