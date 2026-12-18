import { createSignal, For, Show } from 'solid-js'
import { Checkbox } from '@hamur/ui-solid/checkbox'
import { play } from './_play'

const topics = [
  { value: 'releases', label: 'Product releases', checked: true },
  { value: 'security', label: 'Security advisories', checked: true },
  { value: 'events', label: 'Community events', checked: false },
]

export default function CheckboxFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <form
      class="stack"
      onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        setSubmitted(
          [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&') || 'no topics',
        )
      }}
    >
      <div class="checkbox-tree" role="group" aria-label="Email me about">
        <For each={topics}>
          {(topic) => (
            <label class="row">
              <Checkbox.Root
                aria-label={topic.label}
                class="checkbox"
                name="topics"
                value={topic.value}
                defaultChecked={topic.checked}
                {...play('Root')}
              >
                <Checkbox.Indicator class="checkbox-indicator" {...play('Indicator')}>
                  ✓
                </Checkbox.Indicator>
              </Checkbox.Root>
              {topic.label}
            </label>
          )}
        </For>
      </div>
      <button class="button" type="submit">
        Subscribe
      </button>
      <Show when={submitted()}>
        <pre class="output">{submitted()}</pre>
      </Show>
    </form>
  )
}
