import { createSignal, For } from 'solid-js'
import { Tree } from '@hamur/ui-solid/tree'
import { play } from '../play'

const toppings = [
  {
    value: 'cheese',
    label: 'Cheese',
    children: [
      { value: 'mozzarella', label: 'Mozzarella' },
      { value: 'parmesan', label: 'Parmesan' },
    ],
  },
  {
    value: 'vegetables',
    label: 'Vegetables',
    children: [
      { value: 'olives', label: 'Olives' },
      { value: 'peppers', label: 'Peppers' },
      { value: 'onions', label: 'Onions' },
    ],
  },
]

function Row(props: { label: string }) {
  return (
    <Tree.ItemContent class="tree-row" {...play('ItemContent')}>
      <Tree.ItemToggle keepMounted class="tree-toggle" {...play('ItemToggle')}>
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M6 4l4 4-4 4" />
        </svg>
      </Tree.ItemToggle>
      <Tree.ItemIndicator keepMounted class="tree-check" {...play('ItemIndicator')}>
        <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
          <path class="tree-check-mark" d="M3 8.5l3 3 7-7" />
          <path class="tree-check-dash" d="M4 8h8" />
        </svg>
      </Tree.ItemIndicator>
      <Tree.ItemText class="tree-text" {...play('ItemText')}>
        {props.label}
      </Tree.ItemText>
    </Tree.ItemContent>
  )
}

export default function TreeCheckboxExample() {
  const [value, setValue] = createSignal<string[]>(['mozzarella'])
  return (
    <div class="stack">
      <Tree.Root
        class="tree"
        aria-label="Toppings"
        multiple
        cascade
        defaultExpanded={['cheese', 'vegetables']}
        value={value()}
        {...play('Root', { onValueChange: (next: string[]) => setValue(next) })}
      >
        <For each={toppings}>
          {(group) => (
            <Tree.Item value={group.value} class="tree-item" {...play('Item')}>
              <Row label={group.label} />
              <Tree.Group class="tree-group" {...play('Group')}>
                <For each={group.children}>
                  {(topping) => (
                    <Tree.Item value={topping.value} class="tree-item" {...play('Item')}>
                      <Row label={topping.label} />
                    </Tree.Item>
                  )}
                </For>
              </Tree.Group>
            </Tree.Item>
          )}
        </For>
      </Tree.Root>
      <p class="muted">Checked: {value().join(', ') || 'none'}</p>
    </div>
  )
}
