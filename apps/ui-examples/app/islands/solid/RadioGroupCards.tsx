import { createSignal, For } from 'solid-js'
import { Radio } from '@hamur/ui-solid/radio'
import { RadioGroup } from '@hamur/ui-solid/radio-group'
import { play } from './_play'

const options = [
  { value: 'standard', title: 'Standard', detail: '5 to 7 days · Free' },
  { value: 'express', title: 'Express', detail: '2 days · $9' },
  { value: 'overnight', title: 'Overnight', detail: 'Next morning · $24' },
]

export default function RadioGroupCardsExample() {
  const [delivery, setDelivery] = createSignal('standard')
  return (
    <div class="stack">
      <RadioGroup
        class="stack"
        aria-label="Delivery speed"
        value={delivery()}
        {...play('RadioGroup', { onValueChange: (next: string) => setDelivery(next) })}
      >
        <For each={options}>
          {(option) => (
            <label class="radio-card">
              <Radio.Root
                class="radio"
                value={option.value}
                aria-label={option.title}
                {...play('Root')}
              >
                <Radio.Indicator class="radio-indicator" {...play('Indicator')} />
              </Radio.Root>
              <span class="radio-card-text">
                <span class="radio-card-title">{option.title}</span>
                <span class="muted">{option.detail}</span>
              </span>
            </label>
          )}
        </For>
      </RadioGroup>
      <p class="muted">Delivery: {delivery()}</p>
    </div>
  )
}
