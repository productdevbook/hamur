import { For, Show } from 'solid-js'
import { Stepper } from '@hamur/ui-solid/stepper'
import { play } from '../play'

const steps = [
  { value: 'address', title: 'Address', body: 'Ship to 12 Analytical Row, London.' },
  { value: 'shipping', title: 'Shipping', body: 'Standard delivery, three to five days.' },
  { value: 'payment', title: 'Payment', body: 'Pay with the card ending in 4242.' },
]

export default function StepperExample() {
  return (
    <Stepper.Root class="stepper" defaultValue="address" {...play('Root')}>
      <Stepper.List class="stepper-list" aria-label="Checkout" {...play('List')}>
        <For each={steps}>
          {(step, index) => (
            <Stepper.Item value={step.value} class="stepper-item" {...play('Item')}>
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
        <Stepper.Value class="stepper-value" {...play('Value')} />
        <Stepper.Next class="button" {...play('Next')}>
          Continue
        </Stepper.Next>
      </div>
    </Stepper.Root>
  )
}
