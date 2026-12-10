import { createSignal, For } from 'solid-js'
import { Composite } from '@hamur/ui-solid/composite'

const plans = ['Free', 'Pro', 'Team', 'Enterprise']

export default function CompositeControlledExample() {
  const [index, setIndex] = createSignal(0)
  const [reason, setReason] = createSignal('none yet')
  const [plan, setPlan] = createSignal(plans[0])
  return (
    <div class="stack">
      <Composite.Root
        class="composite-radios"
        role="radiogroup"
        aria-label="Plan"
        highlightedIndex={index()}
        onHighlightedIndexChange={(next, eventDetails) => {
          setIndex(next)
          setReason(eventDetails.reason)
          if (eventDetails.reason === 'keyboard') setPlan(plans[next])
        }}
      >
        <For each={plans}>
          {(name) => (
            <Composite.Item
              class="composite-radio"
              role="radio"
              aria-checked={plan() === name ? 'true' : 'false'}
              onClick={() => setPlan(name)}
            >
              {name}
            </Composite.Item>
          )}
        </For>
      </Composite.Root>
      <p class="muted">
        Active index: {index()} · reason: {reason()}
      </p>
      <p class="muted">Plan: {plan()}</p>
    </div>
  )
}
