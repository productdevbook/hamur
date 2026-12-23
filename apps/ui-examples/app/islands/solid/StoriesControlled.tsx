import { createSignal, For } from 'solid-js'
import { Stories } from '@hamur/ui-solid/stories'
import { play } from './_play'

const STORIES = [
  { title: 'Dusk at the harbor', text: 'The last ferry leaves at half past nine.', look: 'dusk' },
  { title: 'Trams of the old town', text: 'Line 28 climbs past the cathedral.', look: 'tram' },
  { title: 'Market morning', text: 'Stalls open at seven.', look: 'market' },
]

export default function StoriesControlledExample() {
  const [value, setValue] = createSignal(0)
  const [playing, setPlaying] = createSignal(true)
  const [note, setNote] = createSignal('none yet')
  return (
    <div class="stories-column">
      <Stories.Root
        class="stories"
        aria-label="Lisbon"
        count={STORIES.length}
        value={value()}
        playing={playing()}
        onValueChange={(next, details) => {
          setValue(next)
          setNote(details.reason)
        }}
        onPlayingChange={(next) => setPlaying(next)}
        onComplete={() => setNote('the end')}
        {...play('Root')}
      >
        <div class="stories-chrome">
          <Stories.Progress class="stories-progress" {...play('Progress')}>
            <For each={STORIES}>
              {(_, index) => (
                <Stories.ProgressSegment
                  class="stories-segment"
                  index={index()}
                  {...play('ProgressSegment')}
                />
              )}
            </For>
          </Stories.Progress>
          <div class="stories-controls">
            <Stories.AutoplayControl class="stories-control" {...play('AutoplayControl')}>
              <svg class="stories-icon-play" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M5 3l8 5-8 5z" />
              </svg>
              <svg class="stories-icon-pause" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M5 3v10M11 3v10" />
              </svg>
            </Stories.AutoplayControl>
          </div>
        </div>
        <Stories.Viewport class="stories-view" {...play('Viewport')}>
          <For each={STORIES}>
            {(story, index) => (
              <Stories.Item
                class={`stories-slide stories-slide-${story.look}`}
                index={index()}
                {...play('Item')}
              >
                <p class="stories-heading">{story.title}</p>
                <p class="stories-text">{story.text}</p>
              </Stories.Item>
            )}
          </For>
        </Stories.Viewport>
        <Stories.Previous class="stories-zone stories-zone-back" {...play('Previous')} />
        <Stories.Next class="stories-zone stories-zone-forward" {...play('Next')} />
      </Stories.Root>
      <div class="stories-buttons">
        <button type="button" class="button" onClick={() => setValue(0)}>
          Start over
        </button>
        <button type="button" class="button" onClick={() => setPlaying(!playing())}>
          {playing() ? 'Stop playing' : 'Resume'}
        </button>
      </div>
      <p class="stories-state">
        Story {value() + 1} of 3 · {note()}
      </p>
    </div>
  )
}
