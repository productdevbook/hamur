import { createSignal, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { TokenField } from '@hamur/ui-solid/token-field'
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

const block = (props: Record<string, unknown>) => <div {...props} />

export default function TokenFieldFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) =>
        setSubmitted(read(details.event.target as HTMLFormElement))
      }
    >
      <Field.Root name="to" class="field">
        <Field.Label nativeLabel={false} render={block}>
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
          <TokenField.Input class="token-field" {...play('Input')} />
          <TokenField.Portal {...play('Portal')}>
            <TokenField.Positioner class="select-positioner" sideOffset={6} {...play('Positioner')}>
              <TokenField.Popup class="select-popup token-field-popup" {...play('Popup')}>
                <TokenField.Empty class="combobox-empty" {...play('Empty')}>
                  No matches.
                </TokenField.Empty>
                <TokenField.List aria-label="People" class="select-list" {...play('List')}>
                  <TokenField.Collection {...play('Collection')}>
                    {(person: Entry) => (
                      <TokenField.Item value={person} class="select-item plain" {...play('Item')}>
                        {person.label}
                      </TokenField.Item>
                    )}
                  </TokenField.Collection>
                </TokenField.List>
              </TokenField.Popup>
            </TokenField.Positioner>
          </TokenField.Portal>
        </TokenField.Root>
        <Field.Error class="error" match="valueMissing">
          Pick at least one person.
        </Field.Error>
      </Field.Root>
      <div class="row">
        <button class="button" type="submit">
          Send
        </button>
        <button class="button" type="reset">
          Reset
        </button>
      </div>
      <Show when={submitted()}>
        <pre class="token-field-output">{submitted()}</pre>
      </Show>
    </Form>
  )
}
