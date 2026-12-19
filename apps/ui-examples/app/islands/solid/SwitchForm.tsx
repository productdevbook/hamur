import { createSignal, Show } from 'solid-js'
import { Switch } from '@hamur/ui-solid/switch'
import { play } from './_play'

export default function SwitchFormExample() {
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
      <label class="row">
        <Switch.Root
          aria-label="Security alerts"
          class="switch"
          name="alerts"
          value="on"
          uncheckedValue="off"
          defaultChecked
          {...play('Root')}
        >
          <Switch.Thumb class="thumb" {...play('Thumb')} />
        </Switch.Root>
        Security alerts
      </label>
      <label class="row">
        <Switch.Root
          aria-label="Weekly digest"
          class="switch"
          name="digest"
          value="weekly"
          {...play('Root')}
        >
          <Switch.Thumb class="thumb" {...play('Thumb')} />
        </Switch.Root>
        Weekly digest
      </label>
      <button class="button" type="submit">
        Save
      </button>
      <Show when={submitted()}>
        <pre class="output">{submitted()}</pre>
      </Show>
    </form>
  )
}
