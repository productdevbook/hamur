import { createSignal, For, Show } from 'solid-js'
import { Stepper } from '@hamur/ui-solid/stepper'
import { play } from './_play'

const steps = [
  { value: 'details', title: 'Details', body: 'Name the project and pick its region.' },
  { value: 'team', title: 'Team', body: 'Invite the people who will work on it.' },
  { value: 'billing', title: 'Billing', body: 'Add a card now or later.', optional: true },
  { value: 'review', title: 'Review', body: 'Check the settings and create the project.' },
]

export default function StepperTabsExample() {
  const [value, setValue] = createSignal('details')
  return (
    <div class="stack">
      <Stepper.Root
        class="stepper"
        pattern="tabs"
        linear={false}
        value={value()}
        {...play('Root', { onValueChange: (next: string) => setValue(next) })}
      >
        <Stepper.List class="stepper-list" aria-label="New project" {...play('List')}>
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
                  <Stepper.Title class="stepper-title" {...play('Title')}>
                    {step.title}
                  </Stepper.Title>
                </Stepper.Trigger>
                <Show when={index() < steps.length - 1}>
                  <Stepper.Separator class="stepper-separator" {...play('Separator')} />
                </Show>
              </Stepper.Item>
            )}
          </For>
        </Stepper.List>
        <For each={steps}>
          {(step) => (
            <Stepper.Panel value={step.value} class="stepper-panel" {...play('Panel')}>
              {step.body}
            </Stepper.Panel>
          )}
        </For>
        <div class="stepper-nav">
          <Stepper.Previous class="button" {...play('Previous')}>
            Back
          </Stepper.Previous>
          <Stepper.Next class="button" {...play('Next')}>
            Continue
          </Stepper.Next>
        </div>
      </Stepper.Root>
      <p class="muted">Current step: {value()}</p>
    </div>
  )
}
