import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { SaveBar } from '@hamur/ui-react/save-bar'
import { play } from './_play'

const save = () => new Promise<void>((resolve) => setTimeout(resolve, 800))

export default function SaveBarExample() {
  return (
    <div className="save-bar-demo">
      <div className="save-bar-frame" role="region" aria-label="Account settings" tabIndex={0}>
        <div className="save-bar-forms">
          <Form id="save-bar-profile" className="stack" submitAction={save}>
            <h3 className="save-bar-heading">Profile</h3>
            <Field.Root name="name" className="field">
              <Field.Label>Name</Field.Label>
              <Field.Control className="input" required defaultValue="Ada Lovelace" />
              <Field.Error className="error" />
            </Field.Root>
            <Field.Root name="title" className="field">
              <Field.Label>Job title</Field.Label>
              <Field.Control className="input" defaultValue="Engineer" />
            </Field.Root>
          </Form>
          <Form id="save-bar-billing" className="stack" submitAction={save}>
            <h3 className="save-bar-heading">Billing</h3>
            <Field.Root name="city" className="field">
              <Field.Label>City</Field.Label>
              <Field.Control className="input" required defaultValue="London" />
              <Field.Error className="error" />
            </Field.Root>
          </Form>
        </div>
        <SaveBar.Root {...play('Root', { forms: ['save-bar-profile', 'save-bar-billing'] })}>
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
    </div>
  )
}
