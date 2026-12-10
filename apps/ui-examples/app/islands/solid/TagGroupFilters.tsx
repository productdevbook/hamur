import { createSignal, For } from 'solid-js'
import { TagGroup } from '@hamur/ui-solid/tag-group'
import { play } from './_play'

const statuses = [
  { value: 'open', label: 'Open' },
  { value: 'in-review', label: 'In review' },
  { value: 'merged', label: 'Merged' },
  { value: 'closed', label: 'Closed' },
  { value: 'archived', label: 'Archived', disabled: true },
]

export default function TagGroupFiltersExample() {
  const [selected, setSelected] = createSignal<string[]>(['open'])
  return (
    <div class="stack">
      <TagGroup.Root
        class="tag-group"
        aria-label="Status"
        selectable
        multiple
        value={selected()}
        {...play('Root', { onValueChange: (next: string[]) => setSelected(next) })}
      >
        <For each={statuses}>
          {(status) => (
            <TagGroup.Tag
              value={status.value}
              disabled={status.disabled}
              class="tag-group-tag"
              {...play('Tag')}
            >
              <TagGroup.TagContent class="tag-group-chip" {...play('TagContent')}>
                <TagGroup.TagText class="tag-group-text" {...play('TagText')}>
                  {status.label}
                </TagGroup.TagText>
              </TagGroup.TagContent>
            </TagGroup.Tag>
          )}
        </For>
      </TagGroup.Root>
      <p class="muted">Showing: {selected().join(', ') || 'everything'}</p>
    </div>
  )
}
