import * as React from 'react'
import { Log } from '@hamur/ui-react/log'
import { play } from './_play'

const steps = [
  'Resolving packages',
  'Restored 214 files from the cache of the previous run',
  'Compiling src',
  'Running tests',
  'Bundling for the browser',
  'Uploading the preview',
]
const time = (index: number) =>
  `12:${String(Math.floor(index / 60)).padStart(2, '0')}:${String(index % 60).padStart(2, '0')}`
const added = (count: number) => (count === 1 ? '1 new line' : `${count} new lines`)

export default function LogExample() {
  const [count, setCount] = React.useState(24)
  const [following, setFollowing] = React.useState(true)
  return (
    <div className="stack">
      <Log.Root
        className="log-box"
        announce="count"
        labels={{ added }}
        following={following}
        {...play('Root', { onFollowingChange: setFollowing })}
      >
        <Log.Viewport
          className="log-viewport log-mono"
          aria-label="Build output"
          renderBeforeHydration
          {...play('Viewport')}
        >
          <Log.Content {...play('Content')}>
            {Array.from({ length: count }, (_, index) => (
              <Log.Item key={index} className="log-line" {...play('Item')}>
                <span className="log-time">{time(index)}</span> {steps[index % steps.length]}
              </Log.Item>
            ))}
          </Log.Content>
        </Log.Viewport>
        <Log.JumpToEnd className="button log-jump" {...play('JumpToEnd')} />
        <Log.Status {...play('Status')} />
      </Log.Root>
      <div className="row">
        <button type="button" className="button" onClick={() => setCount(count + 5)}>
          Add 5 lines
        </button>
        <button type="button" className="button" onClick={() => setFollowing(!following)}>
          {following ? 'Pause' : 'Follow'}
        </button>
      </div>
      <p className="muted">
        {count} lines, {following ? 'following the end' : 'paused'}
      </p>
    </div>
  )
}
