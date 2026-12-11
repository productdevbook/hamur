import { createSignal, For, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { Listbox } from '@hamur/ui-solid/listbox'
import { play } from './_play'

const sizes = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
]
const toppings = [
  { value: 'cheese', label: 'Cheese' },
  { value: 'olives', label: 'Olives' },
  { value: 'peppers', label: 'Peppers' },
]

export default function ListboxFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        // A multiple listbox submits one entry per value: toppings=cheese&toppings=olives.
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="size" class="field">
        <Field.Label class="listbox-label">Size</Field.Label>
        <Listbox.Root class="listbox" required {...play('Root')}>
          <For each={sizes}>
            {(size) => (
              <Listbox.Item value={size.value} class="listbox-item" {...play('Item')}>
                <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>
                  ✓
                </Listbox.ItemIndicator>
                <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>
                  {size.label}
                </Listbox.ItemText>
              </Listbox.Item>
            )}
          </For>
        </Listbox.Root>
        <Field.Error class="error" />
      </Field.Root>
      <Field.Root name="toppings" class="field">
        <Field.Label class="listbox-label">Toppings</Field.Label>
        <Listbox.Root
          class="listbox"
          multiple
          defaultValue={['cheese', 'olives']}
          {...play('Root')}
        >
          <For each={toppings}>
            {(topping) => (
              <Listbox.Item value={topping.value} class="listbox-item" {...play('Item')}>
                <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>
                  ✓
                </Listbox.ItemIndicator>
                <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>
                  {topping.label}
                </Listbox.ItemText>
              </Listbox.Item>
            )}
          </For>
        </Listbox.Root>
      </Field.Root>
      <button class="button" type="submit">
        Order
      </button>
      <Show when={submitted()}>
        <pre class="output">{submitted()}</pre>
      </Show>
    </Form>
  )
}
