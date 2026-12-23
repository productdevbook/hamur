import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Fieldset } from '@hamur/ui-react/fieldset'
import { Repeater } from '@hamur/ui-react/repeater'

const contacts = [{ id: 'ada' }, { id: 'grace' }]
let added = 0
const createContact = () => ({ id: `contact-${(added += 1)}` })

function GripIcon() {
  return (
    <svg
      className="repeater-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" />
    </svg>
  )
}

export default function RepeaterExample() {
  return (
    <Repeater.Root
      className="repeater"
      name="contacts"
      defaultValue={contacts}
      createItem={createContact}
    >
      <Repeater.List className="repeater-list" aria-label="Contacts">
        {(contact: { id: string }, row) => (
          <Repeater.Item key={row.key} className="repeater-item" value={contact}>
            <Repeater.Handle className="repeater-handle">
              <GripIcon />
            </Repeater.Handle>
            <Fieldset.Root className="repeater-fields">
              <Fieldset.Legend className="repeater-legend">Contact {row.index + 1}</Fieldset.Legend>
              <Field.Root name={row.name('name')} className="field">
                <Field.Label>Name</Field.Label>
                <Field.Control className="input" />
              </Field.Root>
              <Field.Root name={row.name('email')} className="field">
                <Field.Label>Email</Field.Label>
                <Field.Control className="input" type="email" />
              </Field.Root>
            </Fieldset.Root>
            <Repeater.Remove className="button repeater-remove">Remove</Repeater.Remove>
          </Repeater.Item>
        )}
      </Repeater.List>
      <div className="row">
        <Repeater.Add className="button">Add contact</Repeater.Add>
        <Repeater.Undo className="button">Undo remove</Repeater.Undo>
      </div>
    </Repeater.Root>
  )
}
