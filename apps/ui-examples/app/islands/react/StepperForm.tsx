import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { Stepper } from '@hamur/ui-react/stepper'
import { play } from './_play'

const steps = [
  { value: 'account', title: 'Account' },
  { value: 'profile', title: 'Profile' },
  { value: 'confirm', title: 'Confirm' },
]

export default function StepperFormExample() {
  const [created, setCreated] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(values) => setCreated(`Created an account for ${String(values.email)}`)}
    >
      <Stepper.Root className="stepper" defaultValue="account" {...play('Root')}>
        <Stepper.List className="stepper-list" aria-label="Sign up" {...play('List')}>
          {steps.map((step, index) => (
            <Stepper.Item
              key={step.value}
              value={step.value}
              className="stepper-item"
              {...play('Item')}
            >
              <Stepper.Trigger className="stepper-trigger" {...play('Trigger')}>
                <Stepper.Indicator className="stepper-indicator" {...play('Indicator')} />
                <Stepper.Title className="stepper-title" {...play('Title')}>
                  {step.title}
                </Stepper.Title>
              </Stepper.Trigger>
              {index < steps.length - 1 ? (
                <Stepper.Separator className="stepper-separator" {...play('Separator')} />
              ) : null}
            </Stepper.Item>
          ))}
        </Stepper.List>
        <Stepper.Panel value="account" className="stepper-panel" {...play('Panel')}>
          <Field.Root name="email" className="field">
            <Field.Label>Email</Field.Label>
            <Field.Control type="email" className="input" required placeholder="ada@example.com" />
            <Field.Error className="error" />
          </Field.Root>
        </Stepper.Panel>
        <Stepper.Panel value="profile" className="stepper-panel" {...play('Panel')}>
          <Field.Root name="name" className="field">
            <Field.Label>Name</Field.Label>
            <Field.Control className="input" required placeholder="Ada Lovelace" />
            <Field.Error className="error" />
          </Field.Root>
        </Stepper.Panel>
        <Stepper.Panel value="confirm" className="stepper-panel" {...play('Panel')}>
          <div className="stack">
            <p className="stepper-note">Check your details, then create the account.</p>
            <button className="button" type="submit">
              Create account
            </button>
          </div>
        </Stepper.Panel>
        <div className="stepper-nav">
          <Stepper.Previous className="button" {...play('Previous')}>
            Back
          </Stepper.Previous>
          <Stepper.Value className="stepper-value" {...play('Value')} />
          <Stepper.Next className="button" {...play('Next')}>
            Continue
          </Stepper.Next>
        </div>
      </Stepper.Root>
      {created ? <p className="muted">{created}</p> : null}
    </Form>
  )
}
