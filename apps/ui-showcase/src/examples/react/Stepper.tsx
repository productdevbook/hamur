import { Stepper } from '@hamur/ui-react/stepper'
import { play } from '../play'

const steps = [
  { value: 'address', title: 'Address', body: 'Ship to 12 Analytical Row, London.' },
  { value: 'shipping', title: 'Shipping', body: 'Standard delivery, three to five days.' },
  { value: 'payment', title: 'Payment', body: 'Pay with the card ending in 4242.' },
]

export default function StepperExample() {
  return (
    <Stepper.Root className="stepper" defaultValue="address" {...play('Root')}>
      <Stepper.List className="stepper-list" aria-label="Checkout" {...play('List')}>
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
        <Stepper.Value className="stepper-value" {...play('Value')} />
        <Stepper.Next className="button" {...play('Next')}>
          Continue
        </Stepper.Next>
      </div>
    </Stepper.Root>
  )
}
