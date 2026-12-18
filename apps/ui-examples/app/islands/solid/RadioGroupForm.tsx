import { createSignal, For, Show } from 'solid-js'
import { Radio } from '@hamur/ui-solid/radio'
import { RadioGroup } from '@hamur/ui-solid/radio-group'
import { play } from './_play'

const sizes = [
  { value: 's', label: 'Small', disabled: false },
  { value: 'm', label: 'Medium', disabled: false },
  { value: 'l', label: 'Large', disabled: false },
  { value: 'xl', label: 'Extra large (sold out)', disabled: true },
]

export default function RadioGroupFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <form
      class="stack"
      onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <RadioGroup
        class="stack"
        aria-label="T-shirt size"
        name="size"
        defaultValue="m"
        {...play('RadioGroup')}
      >
        <For each={sizes}>
          {(size) => (
            <label class="row">
              <Radio.Root
                class="radio"
                value={size.value}
                aria-label={size.label}
                disabled={size.disabled}
                {...play('Root')}
              >
                <Radio.Indicator class="radio-indicator" {...play('Indicator')} />
              </Radio.Root>
              {size.label}
            </label>
          )}
        </For>
      </RadioGroup>
      <button class="button" type="submit">
        Order
      </button>
      <Show when={submitted()}>
        <pre class="output">{submitted()}</pre>
      </Show>
    </form>
  )
}
