import {
  TagGroup,
  TagGroupEmpty,
  TagGroupTag,
  TagGroupTagContent,
  TagGroupTagRemove,
  TagGroupTagText,
} from '@hamur/ui/solid/tag-group'
import { createSignal, For } from 'solid-js'

// shadcn has no Tag Group; its chips are the Tags Input's and its remove buttons the Button's.
export default function TagGroupDemo() {
  const [labels, setLabels] = createSignal(['bug', 'docs', 'performance'])
  return (
    <TagGroup
      aria-label="Labels"
      onRemove={(values) => setLabels((current) => current.filter((l) => !values.includes(l)))}
      class="w-md max-w-full"
    >
      <For each={labels()}>
        {(label) => (
          <TagGroupTag value={label}>
            <TagGroupTagContent>
              <TagGroupTagText />
              <TagGroupTagRemove />
            </TagGroupTagContent>
          </TagGroupTag>
        )}
      </For>
      <TagGroupEmpty>No labels.</TagGroupEmpty>
    </TagGroup>
  )
}
