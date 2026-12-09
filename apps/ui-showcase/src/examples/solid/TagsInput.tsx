import { createSignal, For } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { TagsInput } from '@hamur/ui-solid/tags-input'
import { play } from '../play'

function XIcon() {
  return (
    <svg class="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}

export default function TagsInputExample() {
  const [topics, setTopics] = createSignal(['react', 'vue', 'svelte'])
  return (
    <Field.Root class="field">
      <Field.Label>Topics</Field.Label>
      <TagsInput.Root
        class="tags-input"
        value={topics()}
        {...play('Root', { onValueChange: (next: string[]) => setTopics(next) })}
      >
        <TagsInput.List class="tags-input-list" {...play('List')}>
          <For each={topics()}>
            {(topic) => (
              <TagsInput.Tag value={topic} class="tags-input-tag" {...play('Tag')}>
                <TagsInput.TagContent class="tags-input-chip" {...play('TagContent')}>
                  <TagsInput.TagText class="tags-input-text" {...play('TagText')} />
                  <TagsInput.TagRemove class="tags-input-remove" {...play('TagRemove')}>
                    <XIcon />
                  </TagsInput.TagRemove>
                </TagsInput.TagContent>
              </TagsInput.Tag>
            )}
          </For>
        </TagsInput.List>
        <TagsInput.Input class="tags-input-input" placeholder="Add a topic" {...play('Input')} />
        <TagsInput.Clear class="tags-input-clear" aria-label="Remove all topics" {...play('Clear')}>
          <XIcon />
        </TagsInput.Clear>
      </TagsInput.Root>
      <Field.Description class="muted">
        Press Enter or type a comma to add a topic.
      </Field.Description>
    </Field.Root>
  )
}
