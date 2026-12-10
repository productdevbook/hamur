import {
  TagsInput,
  TagsInputClear,
  TagsInputInput,
  TagsInputList,
  TagsInputTag,
  TagsInputTagContent,
  TagsInputTagEditInput,
  TagsInputTagRemove,
  TagsInputTagText,
} from '@hamur/ui/solid/tags-input'
import { createSignal, For } from 'solid-js'

// Enter or a double-click on a tag edits it; typing a topic already there is refused.
export default function TagsInputEditableDemo() {
  const [topics, setTopics] = createSignal(['react', 'vue'])
  return (
    <TagsInput
      value={topics()}
      onValueChange={(next: string[]) => setTopics(next)}
      editable
      class="w-md max-w-full"
    >
      <TagsInputList aria-label="Topics">
        <For each={topics()}>
          {(topic) => (
            <TagsInputTag value={topic}>
              <TagsInputTagContent>
                <TagsInputTagText />
                <TagsInputTagEditInput />
                <TagsInputTagRemove />
              </TagsInputTagContent>
            </TagsInputTag>
          )}
        </For>
      </TagsInputList>
      <TagsInputInput aria-label="Add a topic" placeholder="Add a topic" />
      <TagsInputClear aria-label="Remove all topics" />
    </TagsInput>
  )
}
