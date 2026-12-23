import { For } from 'solid-js'
import { AlphabetIndex } from '@hamur/ui-solid/alphabet-index'
import { Virtualizer } from '@hamur/ui-solid/virtualizer'
import { play } from './_play'

const firstNames = ['Alex', 'Kim', 'Noor', 'Robin', 'Sam']
const groups = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((letter) => ({
  letter,
  items: Array.from({ length: 40 }, (_, index) => `${letter}. ${firstNames[index % 5]} ${index + 1}`),
}))

type Group = (typeof groups)[number]

export default function AlphabetIndexVirtualizedExample() {
  return (
    <AlphabetIndex.Root class="alphabet-index-frame" {...play('Root')}>
      <Virtualizer<string>
        class="alphabet-index-scroller"
        style={{ height: '498px' }}
        role="region"
        aria-label="1,040 contacts"
        tabindex={0}
        items={groups}
        itemHeight={36}
        estimatedGroupHeaderHeight={32}
        getGroupKey={(group) => (group as Group).letter}
        renderGroupHeader={(group, _index, props) => (
          <h3 {...props} aria-hidden="true" class="alphabet-index-heading">
            {(group as Group).letter}
          </h3>
        )}
      >
        {(name: string, _index: number, props) => (
          <div {...props} class="alphabet-index-row">
            {name}
          </div>
        )}
      </Virtualizer>
      <AlphabetIndex.List class="alphabet-index-list" {...play('List')}>
        <For each={groups}>
          {(group) => (
            <AlphabetIndex.Item
              class="alphabet-index-item"
              value={group.letter}
              {...play('Item')}
            >
              {group.letter}
            </AlphabetIndex.Item>
          )}
        </For>
      </AlphabetIndex.List>
      <AlphabetIndex.Bubble class="alphabet-index-bubble" {...play('Bubble')} />
    </AlphabetIndex.Root>
  )
}
