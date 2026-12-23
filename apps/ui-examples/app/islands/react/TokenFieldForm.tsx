import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { TokenField } from '@hamur/ui-react/token-field'
import { play } from './_play'

interface Entry {
  label: string
  handle: string
}

type Segment = { type: string; text: string; value?: unknown }

const people: Entry[] = [
  { label: 'Alice Johnson', handle: 'alice' },
  { label: 'Ben Okafor', handle: 'ben' },
  { label: 'Chloé Martin', handle: 'chloe' },
  { label: 'Dmitri Ivanov', handle: 'dmitri' },
  { label: 'Emma Larsen', handle: 'emma' },
]

const toToken = (person: Entry) => ({
  text: `@${person.handle}`,
  kind: 'person',
  value: person.handle,
})

const toIds = (value: readonly Segment[]) =>
  value
    .filter((segment) => segment.type === 'token')
    .map((segment) => segment.value)
    .join(',')

const read = (form: HTMLFormElement) =>
  [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')

export default function TokenFieldFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) =>
        setSubmitted(read(details.event.target as HTMLFormElement))
      }
    >
      <Field.Root name="to" className="field">
        <Field.Label nativeLabel={false} render={<div />}>
          To
        </Field.Label>
        <TokenField.Root
          placeholder="Type @ to pick people"
          required
          items={people}
          itemToToken={toToken}
          getFormValue={toIds}
          {...play('Root')}
        >
          <TokenField.Input className="token-field" {...play('Input')} />
          <TokenField.Portal {...play('Portal')}>
            <TokenField.Positioner
              className="select-positioner"
              sideOffset={6}
              {...play('Positioner')}
            >
              <TokenField.Popup className="select-popup token-field-popup" {...play('Popup')}>
                <TokenField.Empty className="combobox-empty" {...play('Empty')}>
                  No matches.
                </TokenField.Empty>
                <TokenField.List aria-label="People" className="select-list" {...play('List')}>
                  <TokenField.Collection {...play('Collection')}>
                    {(person: Entry) => (
                      <TokenField.Item
                        key={person.handle}
                        value={person}
                        className="select-item plain"
                        {...play('Item')}
                      >
                        {person.label}
                      </TokenField.Item>
                    )}
                  </TokenField.Collection>
                </TokenField.List>
              </TokenField.Popup>
            </TokenField.Positioner>
          </TokenField.Portal>
        </TokenField.Root>
        <Field.Error className="error" match="valueMissing">
          Pick at least one person.
        </Field.Error>
      </Field.Root>
      <div className="row">
        <button className="button" type="submit">
          Send
        </button>
        <button className="button" type="reset">
          Reset
        </button>
      </div>
      {submitted ? <pre className="token-field-output">{submitted}</pre> : null}
    </Form>
  )
}
