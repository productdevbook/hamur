import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { SaveBar } from '@hamur/ui-react/save-bar'
import { play } from './_play'

export default function SaveBarActionExample() {
  const [saved, setSaved] = React.useState('')

  async function saveAction(values: Record<string, unknown>) {
    await new Promise((resolve) => setTimeout(resolve, 800))
    if (values.slug === 'admin') {
      return { errors: { slug: 'This address is taken.' } }
    }
    setSaved(JSON.stringify(values))
    return undefined
  }

  return (
    <div className="save-bar-demo">
      <div className="save-bar-frame" role="region" aria-label="Shop settings" tabIndex={0}>
        <div className="save-bar-forms">
          <Form id="save-bar-shop" className="stack">
            <h3 className="save-bar-heading">Shop</h3>
            <Field.Root name="shop" className="field">
              <Field.Label>Shop name</Field.Label>
              <Field.Control className="input" required defaultValue="Corner Bakery" />
              <Field.Error className="error" />
            </Field.Root>
          </Form>
          <Form id="save-bar-address" className="stack">
            <h3 className="save-bar-heading">Web address</h3>
            <Field.Root name="slug" className="field">
              <Field.Label>Address</Field.Label>
              <Field.Control className="input" required defaultValue="corner-bakery" />
              <Field.Description className="muted">Try “admin” to see an error.</Field.Description>
              <Field.Error className="error" />
            </Field.Root>
          </Form>
        </div>
        <SaveBar.Root {...play('Root', { forms: ['save-bar-shop', 'save-bar-address'], saveAction })}>
          <SaveBar.Status {...play('Status')} />
          <SaveBar.Bar className="save-bar" {...play('Bar')}>
            <p className="save-bar-message">Unsaved changes</p>
            <SaveBar.Discard className="button" {...play('Discard')}>
              Discard
            </SaveBar.Discard>
            <SaveBar.Save className="button save-bar-primary" {...play('Save')}>
              Save
            </SaveBar.Save>
          </SaveBar.Bar>
        </SaveBar.Root>
      </div>
      <output className="output save-bar-log">{saved}</output>
    </div>
  )
}
