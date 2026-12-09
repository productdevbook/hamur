import * as React from 'react'
import { TagGroup } from '@hamur/ui-react/tag-group'
import { play } from '../play'

const statuses = [
  { value: 'open', label: 'Open' },
  { value: 'in-review', label: 'In review' },
  { value: 'merged', label: 'Merged' },
  { value: 'closed', label: 'Closed' },
  { value: 'archived', label: 'Archived', disabled: true },
]

export default function TagGroupFiltersExample() {
  const [selected, setSelected] = React.useState<string[]>(['open'])
  return (
    <div className="stack">
      <TagGroup.Root
        className="tag-group"
        aria-label="Status"
        selectable
        multiple
        value={selected}
        {...play('Root', { onValueChange: (next: string[]) => setSelected(next) })}
      >
        {statuses.map((status) => (
          <TagGroup.Tag
            key={status.value}
            value={status.value}
            disabled={status.disabled}
            className="tag-group-tag"
            {...play('Tag')}
          >
            <TagGroup.TagContent className="tag-group-chip" {...play('TagContent')}>
              <TagGroup.TagText className="tag-group-text" {...play('TagText')}>
                {status.label}
              </TagGroup.TagText>
            </TagGroup.TagContent>
          </TagGroup.Tag>
        ))}
      </TagGroup.Root>
      <p className="muted">Showing: {selected.join(', ') || 'everything'}</p>
    </div>
  )
}
