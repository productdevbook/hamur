import { createSignal, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { TransferList } from '@hamur/ui-solid/transfer-list'

const toppings = ['Cheese', 'Mushrooms', 'Olives', 'Onions', 'Peppers', 'Tomatoes']
const block = (props: Record<string, unknown>) => <div {...props} />

function renderTopping(topping: string) {
  return (
    <TransferList.Item class="transfer-list-item" value={topping}>
      <TransferList.ItemIndicator class="transfer-list-item-indicator">
        ✓
      </TransferList.ItemIndicator>
      <TransferList.ItemText class="transfer-list-item-text">{topping}</TransferList.ItemText>
    </TransferList.Item>
  )
}

export default function TransferListFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="toppings" class="field">
        <Field.Label class="transfer-list-heading" nativeLabel={false} render={block}>
          Toppings
        </Field.Label>
        <TransferList.Root
          class="transfer-list"
          items={toppings}
          defaultValue={['Cheese']}
          required
        >
          <TransferList.Source class="transfer-list-side">
            <TransferList.Label class="transfer-list-label">Available</TransferList.Label>
            <TransferList.List class="transfer-list-list">{renderTopping}</TransferList.List>
            <TransferList.Empty class="transfer-list-empty">No topping left</TransferList.Empty>
          </TransferList.Source>
          <div class="transfer-list-actions">
            <TransferList.Action class="button" action="moveToTarget">
              Add
            </TransferList.Action>
            <TransferList.Action class="button" action="moveToSource">
              Remove
            </TransferList.Action>
          </div>
          <TransferList.Target class="transfer-list-side">
            <TransferList.Label class="transfer-list-label">On the pizza</TransferList.Label>
            <TransferList.List class="transfer-list-list">{renderTopping}</TransferList.List>
            <TransferList.Empty class="transfer-list-empty">
              Choose one topping or more
            </TransferList.Empty>
          </TransferList.Target>
        </TransferList.Root>
        <Field.Error class="error" />
      </Field.Root>
      <div class="row">
        <button class="button" type="submit">
          Order
        </button>
        <button class="button" type="reset" onClick={() => setSubmitted('')}>
          Reset
        </button>
      </div>
      <Show when={submitted()}>
        <pre class="output">{submitted()}</pre>
      </Show>
    </Form>
  )
}
