import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { TagsInput } from '@hamur/ui-react/tags-input'
import { play } from './_play'

const MAX = 4

type Rejection = { text: string; errors: string[]; message: string | undefined }

function explain(rejection: Rejection) {
  if (rejection.message) return rejection.message
  if (rejection.errors[0] === 'duplicate') return `${rejection.text} is already added.`
  return `No more than ${MAX} skills.`
}

export default function TagsInputFormExample() {
  const [skills, setSkills] = React.useState<string[]>([])
  const [refused, setRefused] = React.useState('')
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="skills" className="field">
        <Field.Label>Skills</Field.Label>
        <TagsInput.Root
          className="tags-input"
          value={skills}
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
          <TagsInput.List className="tags-input-list" {...play('List')}>
            {skills.map((skill) => (
              <TagsInput.Tag key={skill} value={skill} className="tags-input-tag" {...play('Tag')}>
                <TagsInput.TagContent className="tags-input-chip" {...play('TagContent')}>
                  <TagsInput.TagText className="tags-input-text" {...play('TagText')} />
                  <TagsInput.TagRemove className="tags-input-remove" {...play('TagRemove')}>
                    <svg className="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M4 4l8 8M12 4l-8 8" />
                    </svg>
                  </TagsInput.TagRemove>
                </TagsInput.TagContent>
              </TagsInput.Tag>
            ))}
          </TagsInput.List>
          <TagsInput.Input
            className="tags-input-input"
            placeholder="e.g. typescript"
            {...play('Input')}
          />
        </TagsInput.Root>
        <Field.Description className="muted">
          Up to {MAX} skills, in lowercase letters, digits and hyphens.
        </Field.Description>
        {refused ? <p className="error">{refused}</p> : null}
        <Field.Error className="error" match="valueMissing">
          Add at least one skill.
        </Field.Error>
      </Field.Root>
      <button className="button" type="submit">
        Save
      </button>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
