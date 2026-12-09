import * as React from 'react'
import { Stepper } from '@hamur/ui-react/stepper'
import { play } from '../play'

const steps = [
  { value: 'details', title: 'Details', body: 'Name the project and pick its region.' },
  { value: 'team', title: 'Team', body: 'Invite the people who will work on it.' },
  { value: 'billing', title: 'Billing', body: 'Add a card now or later.', optional: true },
  { value: 'review', title: 'Review', body: 'Check the settings and create the project.' },
]

export default function StepperTabsExample() {
  const [value, setValue] = React.useState('details')
  return (
    <div className="stack">
      <Stepper.Root
        className="stepper"
        pattern="tabs"
        linear={false}
        value={value}
        {...play('Root', { onValueChange: setValue })}
      >
        <Stepper.List className="stepper-list" aria-label="New project" {...play('List')}>
          {steps.map((step, index) => (
            <Stepper.Item
              key={step.value}
              value={step.value}
              optional={step.optional}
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
        {steps.map((step) => (
          <Stepper.Panel
            key={step.value}
            value={step.value}
            className="stepper-panel"
            {...play('Panel')}
          >
            {step.body}
          </Stepper.Panel>
        ))}
        <div className="stepper-nav">
          <Stepper.Previous className="button" {...play('Previous')}>
            Back
          </Stepper.Previous>
          <Stepper.Next className="button" {...play('Next')}>
            Continue
          </Stepper.Next>
        </div>
      </Stepper.Root>
      <p className="muted">Current step: {value}</p>
    </div>
  )
}
