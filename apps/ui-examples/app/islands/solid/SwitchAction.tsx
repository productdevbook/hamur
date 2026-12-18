import { createSignal, Show } from 'solid-js'
import { Switch } from '@hamur/ui-solid/switch'
import { play } from './_play'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export default function SwitchActionExample() {
  const [status, setStatus] = createSignal(
    'Email alerts save. SMS alerts fail, so the switch goes back.',
  )
  const [error, setError] = createSignal('')
  const started = (label: string) => () => {
    setError('')
    setStatus(`Saving ${label}…`)
  }
  const save = (label: string, fails: boolean) => async () => {
    await wait(700)
    if (fails) throw new Error('offline')
    setStatus(`${label} saved`)
  }
  const failed = (label: string) => () => {
    setStatus(`${label} not saved`)
    setError(`Could not save ${label}. The switch is back to its last saved value.`)
  }
  return (
    <div class="stack">
      <label class="row">
        <Switch.Root
          aria-label="Email alerts"
          class="switch"
          defaultChecked
          checkedChangeAction={save('Email alerts', false)}
          onActionError={failed('Email alerts')}
          {...play('Root', { onCheckedChange: started('Email alerts') })}
        >
          <Switch.Thumb class="thumb" {...play('Thumb')} />
        </Switch.Root>
        Email alerts
      </label>
      <label class="row">
        <Switch.Root
          aria-label="SMS alerts"
          class="switch"
          checkedChangeAction={save('SMS alerts', true)}
          onActionError={failed('SMS alerts')}
          {...play('Root', { onCheckedChange: started('SMS alerts') })}
        >
          <Switch.Thumb class="thumb" {...play('Thumb')} />
        </Switch.Root>
        SMS alerts
      </label>
      <p class="muted" role="status">
        {status()}
      </p>
      <Show when={error()}>
        <p class="error" role="alert">
          {error()}
        </p>
      </Show>
    </div>
  )
}
