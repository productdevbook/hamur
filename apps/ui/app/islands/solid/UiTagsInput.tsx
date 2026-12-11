import {
  TagsInput,
  TagsInputInput,
  TagsInputList,
  TagsInputTag,
  TagsInputTagContent,
  TagsInputTagRemove,
  TagsInputTagText,
} from '@hamur/ui/solid/tags-input'
import { createSignal, For } from 'solid-js'

// shadcn has no Tags Input; its box is the Input's and its remove buttons are the Button's.
export default function TagsInputDemo() {
  const [topics, setTopics] = createSignal(['react', 'vue', 'svelte'])
  return (
    <TagsInput
      value={topics()}
      onValueChange={(next: string[]) => setTopics(next)}
      class="w-md max-w-full"
    >
      <TagsInputList aria-label="Topics">
        <For each={topics()}>
          {(topic) => (
            <TagsInputTag value={topic}>
              <TagsInputTagContent>
                <TagsInputTagText />
                <TagsInputTagRemove />
              </TagsInputTagContent>
            </TagsInputTag>
          )}
        </For>
      </TagsInputList>
      <TagsInputInput aria-label="Add a topic" placeholder="Add a topic" />
    </TagsInput>
  )
}
