import { createSignal, For, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { TagsInput } from '@hamur/ui-solid/tags-input'
import { play } from './_play'

const MAX = 4

type Rejection = { text: string; errors: string[]; message: string | undefined }

function explain(rejection: Rejection) {
  if (rejection.message) return rejection.message
  if (rejection.errors[0] === 'duplicate') return `${rejection.text} is already added.`
  return `No more than ${MAX} skills.`
}

export default function TagsInputFormExample() {
  const [skills, setSkills] = createSignal<string[]>([])
  const [refused, setRefused] = createSignal('')
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="skills" class="field">
        <Field.Label>Skills</Field.Label>
        <TagsInput.Root
          class="tags-input"
          value={skills()}
          max={MAX}
          required
          validateTag={(text) =>
            /^[a-z][a-z0-9-]*$/.test(text) || 'Use lowercase letters, digits and hyphens.'
          }
          {...play('Root', {
            onValueChange: (next: string[]) => {
              setSkills(next)
              setRefused('')
            },
            onTagReject: (rejections: Rejection[]) => setRefused(explain(rejections[0])),
          })}
        >
          <TagsInput.List class="tags-input-list" {...play('List')}>
            <For each={skills()}>
              {(skill) => (
                <TagsInput.Tag value={skill} class="tags-input-tag" {...play('Tag')}>
                  <TagsInput.TagContent class="tags-input-chip" {...play('TagContent')}>
                    <TagsInput.TagText class="tags-input-text" {...play('TagText')} />
                    <TagsInput.TagRemove class="tags-input-remove" {...play('TagRemove')}>
                      <svg class="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
                        <path d="M4 4l8 8M12 4l-8 8" />
                      </svg>
                    </TagsInput.TagRemove>
                  </TagsInput.TagContent>
                </TagsInput.Tag>
              )}
            </For>
          </TagsInput.List>
          <TagsInput.Input
            class="tags-input-input"
            placeholder="e.g. typescript"
            {...play('Input')}
          />
        </TagsInput.Root>
        <Field.Description class="muted">
          Up to {MAX} skills, in lowercase letters, digits and hyphens.
        </Field.Description>
        <Show when={refused()}>
          <p class="error">{refused()}</p>
        </Show>
        <Field.Error class="error" match="valueMissing">
          Add at least one skill.
        </Field.Error>
      </Field.Root>
      <button class="button" type="submit">
        Save
      </button>
      <Show when={submitted()}>
        <pre class="output">{submitted()}</pre>
      </Show>
    </Form>
  )
}
