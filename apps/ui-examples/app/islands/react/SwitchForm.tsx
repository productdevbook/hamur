import * as React from 'react'
import { Switch } from '@hamur/ui-react/switch'
import { play } from './_play'

export default function SwitchFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <label className="row">
        <Switch.Root
          aria-label="Security alerts"
          className="switch"
          name="alerts"
          value="on"
          uncheckedValue="off"
          defaultChecked
          {...play('Root')}
        >
          <Switch.Thumb className="thumb" {...play('Thumb')} />
        </Switch.Root>
        Security alerts
      </label>
      <label className="row">
        <Switch.Root
          aria-label="Weekly digest"
          className="switch"
          name="digest"
          value="weekly"
          {...play('Root')}
        >
          <Switch.Thumb className="thumb" {...play('Thumb')} />
        </Switch.Root>
        Weekly digest
      </label>
      <button className="button" type="submit">
        Save
      </button>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </form>
  )
}
