import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Fieldset } from '@hamur/ui-react/fieldset'
import { Form } from '@hamur/ui-react/form'
import { Repeater } from '@hamur/ui-react/repeater'

const phones = [{ id: 'first' }]
let added = 0
const createPhone = () => ({ id: `phone-${(added += 1)}` })

export default function RepeaterFormExample() {
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack repeater"
      errors={errors}
      onFormSubmit={(values, details) => {
        const form = details.event.target as HTMLFormElement
        const short = Object.entries(values)
          .filter(([name, value]) => name.endsWith('.number') && String(value).length < 7)
          .map(([name]) => [name, 'Enter at least 7 digits.'])
        setErrors(Object.fromEntries(short))
        setSubmitted(
          short.length
            ? ''
            : [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'),
        )
      }}
    >
      <Repeater.Root
        className="repeater"
        name="phones"
        defaultValue={phones}
        createItem={createPhone}
        min={1}
      >
        <Repeater.List className="repeater-list" aria-label="Phone numbers">
          {(phone: { id: string }, row) => (
            <Repeater.Item key={row.key} className="repeater-item" value={phone}>
              <Fieldset.Root className="repeater-fields">
                <Fieldset.Legend className="repeater-legend">Phone {row.index + 1}</Fieldset.Legend>
                <Field.Root name={row.name('number')} className="field">
                  <Field.Label>Number</Field.Label>
                  <Field.Control className="input" type="tel" required />
                  <Field.Error className="error" />
                </Field.Root>
                <Field.Root name={row.name('kind')} className="field">
                  <Field.Label>Kind</Field.Label>
                  <Field.Control className="input" defaultValue="mobile" />
                </Field.Root>
              </Fieldset.Root>
              <Repeater.Remove className="button repeater-remove">Remove</Repeater.Remove>
            </Repeater.Item>
          )}
        </Repeater.List>
        <div className="row">
          <Repeater.Add className="button">Add phone</Repeater.Add>
          <Repeater.Undo className="button">Undo remove</Repeater.Undo>
        </div>
      </Repeater.Root>
      <div className="row">
        <button className="button" type="submit">
          Save
        </button>
        <button
          className="button"
          type="reset"
          onClick={() => {
            setErrors({})
            setSubmitted('')
          }}
        >
          Reset
        </button>
      </div>
      {submitted ? <pre className="repeater-output">{submitted}</pre> : null}
    </Form>
  )
}
