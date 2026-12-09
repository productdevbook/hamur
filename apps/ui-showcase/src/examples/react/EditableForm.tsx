import * as React from 'react'
import { Editable } from '@hamur/ui-react/editable'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { play } from '../play'

const USERNAME = /^[a-z0-9-]+$/

export default function EditableFormExample() {
  const [username, setUsername] = React.useState('')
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
      <Field.Root name="username" className="field">
        <Field.Label>Username</Field.Label>
        <Editable.Root
          className="editable"
          value={username}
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
          <Editable.Preview className="editable-preview" {...play('Preview')} />
          <Editable.Input className="editable-input" {...play('Input')} />
        </Editable.Root>
        <Field.Description className="muted">
          Lowercase letters, digits and hyphens.
        </Field.Description>
        {refused ? <p className="error">{refused}</p> : null}
        <Field.Error className="error" match="valueMissing">
          Choose a username.
        </Field.Error>
      </Field.Root>
      <button className="button" type="submit">
        Save
      </button>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
