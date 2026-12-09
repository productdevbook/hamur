import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { TransferList } from '@hamur/ui-react/transfer-list'

const toppings = ['Cheese', 'Mushrooms', 'Olives', 'Onions', 'Peppers', 'Tomatoes']

function renderTopping(topping: string) {
  return (
    <TransferList.Item key={topping} className="transfer-list-item" value={topping}>
      <TransferList.ItemIndicator className="transfer-list-item-indicator">
        ✓
      </TransferList.ItemIndicator>
      <TransferList.ItemText className="transfer-list-item-text">{topping}</TransferList.ItemText>
    </TransferList.Item>
  )
}

export default function TransferListFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="toppings" className="field">
        <Field.Label className="transfer-list-heading" nativeLabel={false} render={<div />}>
          Toppings
        </Field.Label>
        <TransferList.Root
          className="transfer-list"
          items={toppings}
          defaultValue={['Cheese']}
          required
        >
          <TransferList.Source className="transfer-list-side">
            <TransferList.Label className="transfer-list-label">Available</TransferList.Label>
            <TransferList.List className="transfer-list-list">{renderTopping}</TransferList.List>
            <TransferList.Empty className="transfer-list-empty">No topping left</TransferList.Empty>
          </TransferList.Source>
          <div className="transfer-list-actions">
            <TransferList.Action className="button" action="moveToTarget">
              Add
            </TransferList.Action>
            <TransferList.Action className="button" action="moveToSource">
              Remove
            </TransferList.Action>
          </div>
          <TransferList.Target className="transfer-list-side">
            <TransferList.Label className="transfer-list-label">On the pizza</TransferList.Label>
            <TransferList.List className="transfer-list-list">{renderTopping}</TransferList.List>
            <TransferList.Empty className="transfer-list-empty">
              Choose one topping or more
            </TransferList.Empty>
          </TransferList.Target>
        </TransferList.Root>
        <Field.Error className="error" />
      </Field.Root>
      <div className="row">
        <button className="button" type="submit">
          Order
        </button>
        <button className="button" type="reset" onClick={() => setSubmitted('')}>
          Reset
        </button>
      </div>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
