import {
  Stepper,
  StepperIndicator,
  StepperItem,
  StepperList,
  StepperNext,
  StepperPanel,
  StepperPrevious,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
  StepperValue,
} from '@hamur/ui/solid/stepper'
import { For, Show } from 'solid-js'

const steps = [
  { value: 'address', title: 'Address', body: 'Ship to 12 Analytical Row, London.' },
  { value: 'shipping', title: 'Shipping', body: 'Standard delivery, three to five days.' },
  { value: 'payment', title: 'Payment', body: 'Pay with the card ending in 4242.' },
]

// shadcn has no Stepper; the steps are laid out with its Button for Back and Continue.
export default function StepperDemo() {
  return (
    <Stepper defaultValue="shipping" class="w-md max-w-full">
      <StepperList aria-label="Checkout">
        <For each={steps}>
          {(step, index) => (
            <StepperItem value={step.value}>
              <StepperTrigger>
                <StepperIndicator />
                <StepperTitle>{step.title}</StepperTitle>
              </StepperTrigger>
              <Show when={index() < steps.length - 1}>
                <StepperSeparator class="max-sm:hidden" />
              </Show>
            </StepperItem>
          )}
        </For>
      </StepperList>
      <For each={steps}>
        {(step) => <StepperPanel value={step.value}>{step.body}</StepperPanel>}
      </For>
      <div class="flex items-center justify-between gap-2">
        <StepperPrevious>Back</StepperPrevious>
        <StepperValue />
        <StepperNext>Continue</StepperNext>
      </div>
    </Stepper>
  )
}
