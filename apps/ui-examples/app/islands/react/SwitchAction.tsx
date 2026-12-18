import * as React from 'react'
import { Switch } from '@hamur/ui-react/switch'
import { play } from './_play'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export default function SwitchActionExample() {
  const [status, setStatus] = React.useState(
    'Email alerts save. SMS alerts fail, so the switch goes back.',
  )
  const [error, setError] = React.useState('')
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
    <div className="stack">
      <label className="row">
        <Switch.Root
          aria-label="Email alerts"
          className="switch"
          defaultChecked
          checkedChangeAction={save('Email alerts', false)}
          onActionError={failed('Email alerts')}
          {...play('Root', { onCheckedChange: started('Email alerts') })}
        >
          <Switch.Thumb className="thumb" {...play('Thumb')} />
        </Switch.Root>
        Email alerts
      </label>
      <label className="row">
        <Switch.Root
          aria-label="SMS alerts"
          className="switch"
          checkedChangeAction={save('SMS alerts', true)}
          onActionError={failed('SMS alerts')}
          {...play('Root', { onCheckedChange: started('SMS alerts') })}
        >
          <Switch.Thumb className="thumb" {...play('Thumb')} />
        </Switch.Root>
        SMS alerts
      </label>
      <p className="muted" role="status">
        {status}
      </p>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
