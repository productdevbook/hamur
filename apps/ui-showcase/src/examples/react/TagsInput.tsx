import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { TagsInput } from '@hamur/ui-react/tags-input'
import { play } from '../play'

function XIcon() {
  return (
    <svg className="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}

export default function TagsInputExample() {
  const [topics, setTopics] = React.useState(['react', 'vue', 'svelte'])
  return (
    <Field.Root className="field">
      <Field.Label>Topics</Field.Label>
      <TagsInput.Root
        className="tags-input"
        value={topics}
        {...play('Root', { onValueChange: (next: string[]) => setTopics(next) })}
      >
        <TagsInput.List className="tags-input-list" {...play('List')}>
          {topics.map((topic) => (
            <TagsInput.Tag key={topic} value={topic} className="tags-input-tag" {...play('Tag')}>
              <TagsInput.TagContent className="tags-input-chip" {...play('TagContent')}>
                <TagsInput.TagText className="tags-input-text" {...play('TagText')} />
                <TagsInput.TagRemove className="tags-input-remove" {...play('TagRemove')}>
                  <XIcon />
                </TagsInput.TagRemove>
              </TagsInput.TagContent>
            </TagsInput.Tag>
          ))}
        </TagsInput.List>
        <TagsInput.Input
          className="tags-input-input"
          placeholder="Add a topic"
          {...play('Input')}
        />
        <TagsInput.Clear
          className="tags-input-clear"
          aria-label="Remove all topics"
          {...play('Clear')}
        >
          <XIcon />
        </TagsInput.Clear>
      </TagsInput.Root>
      <Field.Description className="muted">
        Press Enter or type a comma to add a topic.
      </Field.Description>
    </Field.Root>
  )
}
