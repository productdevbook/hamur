import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { SaveBar } from '@hamur/ui-solid/save-bar'
import { play } from './_play'

const save = () => new Promise<void>((resolve) => setTimeout(resolve, 800))

export default function SaveBarExample() {
  return (
    <div class="save-bar-demo">
      <div class="save-bar-frame" role="region" aria-label="Account settings" tabindex="0">
        <div class="save-bar-forms">
          <Form id="save-bar-profile" class="stack" submitAction={save}>
            <h3 class="save-bar-heading">Profile</h3>
            <Field.Root name="name" class="field">
              <Field.Label>Name</Field.Label>
              <Field.Control class="input" required defaultValue="Ada Lovelace" />
              <Field.Error class="error" />
            </Field.Root>
            <Field.Root name="title" class="field">
              <Field.Label>Job title</Field.Label>
              <Field.Control class="input" defaultValue="Engineer" />
            </Field.Root>
          </Form>
          <Form id="save-bar-billing" class="stack" submitAction={save}>
            <h3 class="save-bar-heading">Billing</h3>
            <Field.Root name="city" class="field">
              <Field.Label>City</Field.Label>
              <Field.Control class="input" required defaultValue="London" />
              <Field.Error class="error" />
            </Field.Root>
          </Form>
        </div>
        <SaveBar.Root {...play('Root', { forms: ['save-bar-profile', 'save-bar-billing'] })}>
          <SaveBar.Status {...play('Status')} />
          <SaveBar.Bar class="save-bar" {...play('Bar')}>
            <p class="save-bar-message">Unsaved changes</p>
            <SaveBar.Discard class="button" {...play('Discard')}>
              Discard
            </SaveBar.Discard>
            <SaveBar.Save class="button save-bar-primary" {...play('Save')}>
              Save
            </SaveBar.Save>
          </SaveBar.Bar>
        </SaveBar.Root>
      </div>
    </div>
  )
}
