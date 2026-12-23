import { AlphabetIndex } from '@hamur/ui-react/alphabet-index'
import { Virtualizer } from '@hamur/ui-react/virtualizer'
import { play } from './_play'

const firstNames = ['Alex', 'Kim', 'Noor', 'Robin', 'Sam']
const groups = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((letter) => ({
  letter,
  items: Array.from({ length: 40 }, (_, index) => `${letter}. ${firstNames[index % 5]} ${index + 1}`),
}))

type Group = (typeof groups)[number]

export default function AlphabetIndexVirtualizedExample() {
  return (
    <AlphabetIndex.Root className="alphabet-index-frame" {...play('Root')}>
      <Virtualizer<string>
        className="alphabet-index-scroller"
        style={{ height: 498 }}
        role="region"
        aria-label="1,040 contacts"
        tabIndex={0}
        items={groups}
        itemHeight={36}
        estimatedGroupHeaderHeight={32}
        getGroupKey={(group) => (group as Group).letter}
        renderGroupHeader={(group, _index, props) => (
          <h3 {...props} className="alphabet-index-heading">
            {(group as Group).letter}
          </h3>
        )}
      >
        {(name: string, _index: number, props) => (
          <div {...props} className="alphabet-index-row">
            {name}
          </div>
        )}
      </Virtualizer>
      <AlphabetIndex.List className="alphabet-index-list" {...play('List')}>
        {groups.map((group) => (
          <AlphabetIndex.Item
            key={group.letter}
            className="alphabet-index-item"
            value={group.letter}
            {...play('Item')}
          >
            {group.letter}
          </AlphabetIndex.Item>
        ))}
      </AlphabetIndex.List>
      <AlphabetIndex.Bubble className="alphabet-index-bubble" {...play('Bubble')} />
    </AlphabetIndex.Root>
  )
}
