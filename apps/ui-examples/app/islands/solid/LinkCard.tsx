import { createSignal, For } from 'solid-js'
import { LinkCard } from '@hamur/ui-solid/link-card'
import { play } from './_play'

const CARDS = [
  {
    id: 'tides',
    title: 'Reading a tide table',
    text: 'Heights are measured from chart datum, so a low figure can still leave water over the bar.',
    author: 'Nermin Aydın',
    reads: [3, 5, 4, 7, 9],
  },
  {
    id: 'sourdough',
    title: 'A starter that survives a holiday',
    text: 'Feed it, chill it and leave it alone: ten days in the fridge do it no harm.',
    author: 'Jonas Weber',
    reads: [2, 2, 4, 5, 6],
  },
]

const item = (props: Record<string, unknown>) => <li {...props} />
const stay = (event: MouseEvent) => event.preventDefault()

export default function LinkCardExample() {
  const [saved, setSaved] = createSignal<string[]>([])
  const toggle = (id: string) =>
    setSaved((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]))
  return (
    <ul class="link-card-list">
      <For each={CARDS}>
        {(card) => (
          <LinkCard.Root class="link-card" render={item} {...play('Root')}>
            <span class="link-card-media" aria-hidden="true" />
            <h3 class="link-card-title">
              <LinkCard.Link class="link-card-link" href={`#${card.id}`} {...play('Link')}>
                {card.title}
              </LinkCard.Link>
            </h3>
            <p class="link-card-text">{card.text}</p>
            <div
              class="link-card-chart"
              role="img"
              aria-label="Reads this week, rising"
              onClick={stay}
              onAuxClick={stay}
            >
              {card.reads.map((value) => (
                <span style={{ height: `${value * 10}%` }} />
              ))}
            </div>
            <div class="link-card-actions">
              <a class="link-card-author" href={`#${card.id}-author`}>
                {card.author}
              </a>
              <button
                type="button"
                class="button"
                aria-pressed={saved().includes(card.id) ? 'true' : 'false'}
                onClick={() => toggle(card.id)}
              >
                Save
              </button>
            </div>
          </LinkCard.Root>
        )}
      </For>
    </ul>
  )
}
