import { createSignal } from 'solid-js'
import { Editable } from '@hamur/ui-solid/editable'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { play } from '../play'

const USERNAME = /^[a-z0-9-]+$/

export default function EditableFormExample() {
  const [username, setUsername] = createSignal('')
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
      <Field.Root name="username" class="field">
        <Field.Label>Username</Field.Label>
        <Editable.Root
          class="editable"
          value={username()}
          required
          placeholder="Choose a username"
          {...play('Root', {
            onValueChange: (next: string, details: { cancel: () => void }) => {
              if (!USERNAME.test(next)) {
                details.cancel()
                setRefused('Use lowercase letters, digits and hyphens.')
                return
              }
              setUsername(next)
              setRefused('')
            },
          })}
        >
          <Editable.Preview class="editable-preview" {...play('Preview')} />
          <Editable.Input class="editable-input" {...play('Input')} />
        </Editable.Root>
        <Field.Description class="muted">Lowercase letters, digits and hyphens.</Field.Description>
        {refused() ? <p class="error">{refused()}</p> : null}
        <Field.Error class="error" match="valueMissing">
          Choose a username.
        </Field.Error>
      </Field.Root>
      <button class="button" type="submit">
        Save
      </button>
      {submitted() ? <pre class="output">{submitted()}</pre> : null}
    </Form>
  )
}
