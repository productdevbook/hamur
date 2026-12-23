import { For } from 'solid-js'
import { AlphabetIndex } from '@hamur/ui-solid/alphabet-index'
import { play } from './_play'

const groups: Record<string, string[]> = {
  A: ['Accra', 'Amman', 'Athens'],
  B: ['Baku', 'Bergen', 'Bogota'],
  C: ['Cairo', 'Cusco', 'Cork'],
  D: ['Dakar', 'Delhi', 'Dublin'],
  E: ['Essen', 'Evora'],
  F: ['Fez', 'Florence'],
  H: ['Hanoi', 'Helsinki'],
  I: ['Izmir', 'Innsbruck'],
  K: ['Kigali', 'Kyoto'],
  L: ['Lagos', 'Lima', 'Lisbon'],
  M: ['Malmo', 'Manila', 'Montreal'],
}
const letters = [...'ABCDEFGHIJKLM']

export default function AlphabetIndexStickyExample() {
  return (
    <AlphabetIndex.Root
      class="alphabet-index-frame alphabet-index-stuck"
      {...play('Root')}
    >
      <div class="alphabet-index-scroller" role="region" aria-label="Cities" tabindex={0}>
        <div class="alphabet-index-bar">Cities</div>
        <For each={Object.entries(groups)}>
          {([letter, names]) => (
            <AlphabetIndex.Section value={letter} {...play('Section')}>
              <h3 class="alphabet-index-heading">{letter}</h3>
              <ul class="alphabet-index-names">
                <For each={names}>{(name) => <li>{name}</li>}</For>
              </ul>
            </AlphabetIndex.Section>
          )}
        </For>
      </div>
      <AlphabetIndex.List class="alphabet-index-list" {...play('List')}>
        <For each={letters}>
          {(letter) => (
            <AlphabetIndex.Item
              class="alphabet-index-item"
              value={letter}
              disabled={!groups[letter]}
              {...play('Item')}
            >
              {letter}
            </AlphabetIndex.Item>
          )}
        </For>
      </AlphabetIndex.List>
      <AlphabetIndex.Bubble class="alphabet-index-bubble" {...play('Bubble')} />
    </AlphabetIndex.Root>
  )
}
