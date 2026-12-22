import { createSignal, For } from 'solid-js'
import { Log } from '@hamur/ui-solid/log'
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
  const [count, setCount] = createSignal(24)
  const [following, setFollowing] = createSignal(true)
  return (
    <div class="stack">
      <Log.Root
        class="log-box"
        announce="count"
        labels={{ added }}
        following={following()}
        {...play('Root', { onFollowingChange: setFollowing })}
      >
        <Log.Viewport
          class="log-viewport log-mono"
          aria-label="Build output"
          renderBeforeHydration
          {...play('Viewport')}
        >
          <Log.Content {...play('Content')}>
            <For each={Array.from({ length: count() }, (_, index) => index)}>
              {(index) => (
                <Log.Item class="log-line" {...play('Item')}>
                  <span class="log-time">{time(index)}</span> {steps[index % steps.length]}
                </Log.Item>
              )}
            </For>
          </Log.Content>
        </Log.Viewport>
        <Log.JumpToEnd class="button log-jump" {...play('JumpToEnd')} />
        <Log.Status {...play('Status')} />
      </Log.Root>
      <div class="row">
        <button type="button" class="button" onClick={() => setCount(count() + 5)}>
          Add 5 lines
        </button>
        <button type="button" class="button" onClick={() => setFollowing(!following())}>
          {following() ? 'Pause' : 'Follow'}
        </button>
      </div>
      <p class="muted">
        {count()} lines, {following() ? 'following the end' : 'paused'}
      </p>
    </div>
  )
}
