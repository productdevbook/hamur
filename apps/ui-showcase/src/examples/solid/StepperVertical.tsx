import { For, Show } from 'solid-js'
import { Stepper } from '@hamur/ui-solid/stepper'
import { play } from '../play'

const steps: {
  value: string
  title: string
  description: string
  body: string
  optional?: boolean
}[] = [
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
      class="stepper"
      orientation="vertical"
      defaultValue="repository"
      {...play('Root')}
    >
      <Stepper.List class="stepper-list" aria-label="New repository" {...play('List')}>
        <For each={steps}>
          {(step, index) => (
            <Stepper.Item
              value={step.value}
              optional={step.optional}
              class="stepper-item"
              {...play('Item')}
            >
              <Stepper.Trigger class="stepper-trigger" {...play('Trigger')}>
                <Stepper.Indicator class="stepper-indicator" {...play('Indicator')} />
                <span class="stepper-text">
                  <Stepper.Title class="stepper-title" {...play('Title')}>
                    {step.title}
                  </Stepper.Title>
                  <Stepper.Description class="stepper-description" {...play('Description')}>
                    {step.description}
                  </Stepper.Description>
                </span>
              </Stepper.Trigger>
              <Show when={index() < steps.length - 1}>
                <Stepper.Separator class="stepper-separator" {...play('Separator')} />
              </Show>
              <Stepper.Panel value={step.value} class="stepper-panel" {...play('Panel')}>
                <p class="stepper-note">{step.body}</p>
                <div class="stepper-nav">
                  <Show when={index() > 0}>
                    <Stepper.Previous class="button" {...play('Previous')}>
                      Back
                    </Stepper.Previous>
                  </Show>
                  <Show when={index() < steps.length - 1}>
                    <Stepper.Next class="button" {...play('Next')}>
                      Continue
                    </Stepper.Next>
                  </Show>
                </div>
              </Stepper.Panel>
            </Stepper.Item>
          )}
        </For>
      </Stepper.List>
    </Stepper.Root>
  )
}
