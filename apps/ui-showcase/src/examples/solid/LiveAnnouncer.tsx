import { For, createSignal } from 'solid-js'
import { LiveAnnouncer, announce } from '@hamur/ui-solid/live-announcer'
import { play } from '../play'

export default function LiveAnnouncerExample() {
  const [items, setItems] = createSignal<string[]>([])
  const [said, setSaid] = createSignal('Nothing yet')
  return (
    <div class="stack">
      <LiveAnnouncer {...play('LiveAnnouncer')} />
      <div class="actions">
        <button
          class="button"
          type="button"
          onClick={() => {
            setItems((list) => [...list, `Item ${list.length + 1}`])
            announce('Item added')
            setSaid('Item added (polite)')
          }}
        >
          Add item
        </button>
        <button
          class="button danger"
          type="button"
          onClick={() => {
            announce('Could not add item', { politeness: 'assertive' })
            setSaid('Could not add item (assertive)')
          }}
        >
          Add with error
        </button>
      </div>
      <ul class="la-list">
        <For each={items()}>{(item) => <li>{item}</li>}</For>
      </ul>
      <p class="muted">
        Announced: <span class="la-said">{said()}</span>
      </p>
    </div>
  )
}
