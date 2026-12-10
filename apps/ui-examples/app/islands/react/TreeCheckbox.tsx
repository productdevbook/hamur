import * as React from 'react'
import { Tree } from '@hamur/ui-react/tree'
import { play } from './_play'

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
    <Tree.ItemContent className="tree-row" {...play('ItemContent')}>
      <Tree.ItemToggle keepMounted className="tree-toggle" {...play('ItemToggle')}>
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M6 4l4 4-4 4" />
        </svg>
      </Tree.ItemToggle>
      <Tree.ItemIndicator keepMounted className="tree-check" {...play('ItemIndicator')}>
        <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
          <path className="tree-check-mark" d="M3 8.5l3 3 7-7" />
          <path className="tree-check-dash" d="M4 8h8" />
        </svg>
      </Tree.ItemIndicator>
      <Tree.ItemText className="tree-text" {...play('ItemText')}>
        {props.label}
      </Tree.ItemText>
    </Tree.ItemContent>
  )
}

export default function TreeCheckboxExample() {
  const [value, setValue] = React.useState<string[]>(['mozzarella'])
  return (
    <div className="stack">
      <Tree.Root
        className="tree"
        aria-label="Toppings"
        multiple
        cascade
        defaultExpanded={['cheese', 'vegetables']}
        value={value}
        {...play('Root', { onValueChange: setValue })}
      >
        {toppings.map((group) => (
          <Tree.Item key={group.value} value={group.value} className="tree-item" {...play('Item')}>
            <Row label={group.label} />
            <Tree.Group className="tree-group" {...play('Group')}>
              {group.children.map((topping) => (
                <Tree.Item
                  key={topping.value}
                  value={topping.value}
                  className="tree-item"
                  {...play('Item')}
                >
                  <Row label={topping.label} />
                </Tree.Item>
              ))}
            </Tree.Group>
          </Tree.Item>
        ))}
      </Tree.Root>
      <p className="muted">Checked: {value.join(', ') || 'none'}</p>
    </div>
  )
}
