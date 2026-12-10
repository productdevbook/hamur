import {
  TagGroup,
  TagGroupTag,
  TagGroupTagContent,
  TagGroupTagText,
} from '@hamur/ui/solid/tag-group'
import { For } from 'solid-js'

const statuses = [
  { value: 'open', label: 'Open' },
  { value: 'in-review', label: 'In review' },
  { value: 'merged', label: 'Merged' },
  { value: 'archived', label: 'Archived', disabled: true },
]

export default function TagGroupSelectableDemo() {
  return (
    <TagGroup
      aria-label="Status"
      selectable
      multiple
      defaultValue={['open']}
      class="w-md max-w-full"
    >
      <For each={statuses}>
        {(status) => (
          <TagGroupTag value={status.value} disabled={status.disabled}>
            <TagGroupTagContent>
              <TagGroupTagText>{status.label}</TagGroupTagText>
            </TagGroupTagContent>
          </TagGroupTag>
        )}
      </For>
    </TagGroup>
  )
}
