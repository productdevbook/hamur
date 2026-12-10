import { Stepper } from '@hamur/ui-react/stepper'
import { play } from './_play'

const steps = [
  {
    value: 'repository',
    title: 'Create a repository',
    description: 'Name it and choose who can see it',
    body: 'A public repository named analytical-engine.',
  },
  {
    value: 'readme',
    title: 'Add a README',
    description: 'Say what the project does',
    body: 'A README with a title and one paragraph.',
  },
  {
    value: 'collaborators',
    title: 'Invite collaborators',
    description: 'You can do this later',
    body: 'No one invited yet.',
    optional: true,
  },
]

export default function StepperVerticalExample() {
  return (
    <Stepper.Root
      className="stepper"
      orientation="vertical"
      defaultValue="repository"
      {...play('Root')}
    >
      <Stepper.List className="stepper-list" aria-label="New repository" {...play('List')}>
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
              <span className="stepper-text">
                <Stepper.Title className="stepper-title" {...play('Title')}>
                  {step.title}
                </Stepper.Title>
                <Stepper.Description className="stepper-description" {...play('Description')}>
                  {step.description}
                </Stepper.Description>
              </span>
            </Stepper.Trigger>
            {index < steps.length - 1 ? (
              <Stepper.Separator className="stepper-separator" {...play('Separator')} />
            ) : null}
            <Stepper.Panel value={step.value} className="stepper-panel" {...play('Panel')}>
              <p className="stepper-note">{step.body}</p>
              <div className="stepper-nav">
                {index > 0 ? (
                  <Stepper.Previous className="button" {...play('Previous')}>
                    Back
                  </Stepper.Previous>
                ) : null}
                {index < steps.length - 1 ? (
                  <Stepper.Next className="button" {...play('Next')}>
                    Continue
                  </Stepper.Next>
                ) : null}
              </div>
            </Stepper.Panel>
          </Stepper.Item>
        ))}
      </Stepper.List>
    </Stepper.Root>
  )
}
