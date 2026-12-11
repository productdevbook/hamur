import * as React from 'react'
import { Composite } from '@hamur/ui-react/composite'

const plans = ['Free', 'Pro', 'Team', 'Enterprise']

export default function CompositeControlledExample() {
  const [index, setIndex] = React.useState(0)
  const [reason, setReason] = React.useState('none yet')
  const [plan, setPlan] = React.useState(plans[0])
  return (
    <div className="stack">
      <Composite.Root
        className="composite-radios"
        role="radiogroup"
        aria-label="Plan"
        highlightedIndex={index}
        onHighlightedIndexChange={(next, eventDetails) => {
          setIndex(next)
          setReason(eventDetails.reason)
          if (eventDetails.reason === 'keyboard') setPlan(plans[next])
        }}
      >
        {plans.map((name) => (
          <Composite.Item
            key={name}
            className="composite-radio"
            role="radio"
            aria-checked={plan === name}
            onClick={() => setPlan(name)}
          >
            {name}
          </Composite.Item>
        ))}
      </Composite.Root>
      <p className="muted">
        Active index: {index} · reason: {reason}
      </p>
      <p className="muted">Plan: {plan}</p>
    </div>
  )
}
