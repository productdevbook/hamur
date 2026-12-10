import { createSignal } from 'solid-js'
import { Radio } from '@hamur/ui-solid/radio'
import { RadioGroup } from '@hamur/ui-solid/radio-group'
import { play } from './_play'

export default function RadioExample() {
  const [size, setSize] = createSignal('medium')
  return (
    <div class="stack">
      <RadioGroup class="stack" defaultValue="medium" onValueChange={(value) => setSize(value)}>
        <label class="row">
          <Radio.Root class="radio" value="small" {...play('Root')}>
            <Radio.Indicator class="radio-indicator" {...play('Indicator')} />
          </Radio.Root>
          Small
        </label>
        <label class="row">
          <Radio.Root class="radio" value="medium" {...play('Root')}>
            <Radio.Indicator class="radio-indicator" {...play('Indicator')} />
          </Radio.Root>
          Medium
        </label>
        <label class="row">
          <Radio.Root class="radio" value="large" disabled {...play('Root')}>
            <Radio.Indicator class="radio-indicator" {...play('Indicator')} />
          </Radio.Root>
          Large (sold out)
        </label>
      </RadioGroup>
      <p class="muted">Size: {size()}</p>
    </div>
  )
}
