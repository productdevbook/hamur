import { createSignal, For, Show, untrack } from 'solid-js'
import { Dialog } from '@hamur/ui-solid/dialog'
import { Stories } from '@hamur/ui-solid/stories'
import { play } from './_play'

const PEOPLE = [
  {
    name: 'Ana',
    stories: [
      { title: 'Dusk at the harbor', text: 'The last ferry leaves late.', look: 'dusk' },
      { title: 'Trams of the old town', text: 'Line 28 climbs the hill.', look: 'tram' },
    ],
  },
  {
    name: 'Bo',
    stories: [
      { title: 'Market morning', text: 'Stalls open at seven.', look: 'market' },
      { title: 'Lanterns by the river', text: 'The night market closes at one.', look: 'dusk' },
    ],
  },
]

export default function StoriesDialogExample() {
  const [open, setOpen] = createSignal(false)
  const [current, setCurrent] = createSignal(0)
  const [seen, setSeen] = createSignal<string[]>([])
  const firstUnseen = (stories: { title: string }[]) =>
    Math.max(
      0,
      untrack(() => stories.findIndex((story) => !seen().includes(story.title))),
    )
  function onComplete() {
    if (current() < PEOPLE.length - 1) setCurrent(current() + 1)
    else setOpen(false)
  }
  return (
    <Dialog.Root open={open()} onOpenChange={(next) => setOpen(next)}>
      <div class="stories-tray">
        <For each={PEOPLE}>
          {(each, index) => (
            <button
              type="button"
              class="stories-avatar"
              aria-label={`Stories by ${each.name}`}
              data-seen={
                each.stories.every((story) => seen().includes(story.title)) ? '' : undefined
              }
              onClick={() => {
                setCurrent(index())
                setOpen(true)
              }}
            >
              {each.name}
            </button>
          )}
        </For>
      </div>
      <Dialog.Portal>
        <Dialog.Backdrop class="stories-backdrop" />
        <Dialog.Popup class="stories-popup">
          <Dialog.Title class="stories-title">Stories</Dialog.Title>
          <Show when={PEOPLE[current()]} keyed>
            {(person) => (
              <Stories.Root
                class="stories"
                aria-label={person.name}
                count={person.stories.length}
                defaultValue={firstUnseen(person.stories)}
                onItemSeen={(index) => setSeen((all) => [...all, person.stories[index].title])}
                onComplete={onComplete}
                onStartReached={() => setCurrent(Math.max(0, current() - 1))}
                {...play('Root')}
              >
                <div class="stories-chrome">
                  <Stories.Progress class="stories-progress" {...play('Progress')}>
                    <For each={person.stories}>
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
                  <For each={person.stories}>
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
            )}
          </Show>
          <Dialog.Close class="button">Close</Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
