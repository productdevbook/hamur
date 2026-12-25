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
} from '@hamur/ui/react/stepper'

const steps = [
  { value: 'address', title: 'Address', body: 'Ship to 12 Analytical Row, London.' },
  { value: 'shipping', title: 'Shipping', body: 'Standard delivery, three to five days.' },
  { value: 'payment', title: 'Payment', body: 'Pay with the card ending in 4242.' },
]

// shadcn has no Stepper; the steps are laid out with its Button for Back and Continue.
export default function StepperDemo() {
  return (
    <Stepper defaultValue="shipping" className="w-md max-w-full">
      <StepperList aria-label="Checkout">
        {steps.map((step, index) => (
          <StepperItem key={step.value} value={step.value}>
            <StepperTrigger>
              <StepperIndicator />
              <StepperTitle>{step.title}</StepperTitle>
            </StepperTrigger>
            {index < steps.length - 1 ? <StepperSeparator className="max-sm:hidden" /> : null}
          </StepperItem>
        ))}
      </StepperList>
      {steps.map((step) => (
        <StepperPanel key={step.value} value={step.value}>
          {step.body}
        </StepperPanel>
      ))}
      <div className="flex items-center justify-between gap-2">
        <StepperPrevious>Back</StepperPrevious>
        <StepperValue />
        <StepperNext>Continue</StepperNext>
      </div>
    </Stepper>
  )
}
