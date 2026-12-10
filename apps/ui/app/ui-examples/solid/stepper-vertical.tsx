import {
  Stepper,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperList,
  StepperNext,
  StepperPanel,
  StepperPrevious,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
} from '@/components/ui/stepper'
import { For, Show } from 'solid-js'

const steps = [
  {
    value: 'address',
    title: 'Address',
    description: 'Where to ship',
    body: 'Ship to 12 Analytical Row, London.',
  },
  {
    value: 'shipping',
    title: 'Shipping',
    description: 'How fast',
    body: 'Standard delivery, three to five days.',
  },
  {
    value: 'payment',
    title: 'Payment',
    description: 'How to pay',
    body: 'Pay with the card ending in 4242.',
  },
]

// shadcn has no Stepper; each panel sits in its step, under the title.
export default function StepperVerticalDemo() {
  return (
    <Stepper orientation="vertical" defaultValue="shipping" class="w-sm max-w-full">
      <StepperList aria-label="Checkout">
        <For each={steps}>
          {(step, index) => (
            <StepperItem value={step.value}>
              <StepperTrigger>
                <StepperIndicator />
                <span class="flex flex-col items-start gap-0.5">
                  <StepperTitle>{step.title}</StepperTitle>
                  <StepperDescription>{step.description}</StepperDescription>
                </span>
              </StepperTrigger>
              <Show when={index() < steps.length - 1}>
                <StepperSeparator />
              </Show>
              <StepperPanel value={step.value}>
                <p>{step.body}</p>
                <div class="mt-3 flex gap-2">
                  <Show when={index() > 0}>
                    <StepperPrevious size="sm">Back</StepperPrevious>
                  </Show>
                  <Show when={index() < steps.length - 1}>
                    <StepperNext size="sm">Continue</StepperNext>
                  </Show>
                </div>
              </StepperPanel>
            </StepperItem>
          )}
        </For>
      </StepperList>
    </Stepper>
  )
}
