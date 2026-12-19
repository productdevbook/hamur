import * as React from 'react'
import { Toggle } from '@hamur/ui-react/toggle'
import { play } from './_play'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export default function ToggleActionExample() {
  const [status, setStatus] = React.useState(
    'Every second save fails, so you can see the toggle go back.',
  )
  const [error, setError] = React.useState('')
  const saves = React.useRef(0)
  const started = () => {
    setError('')
    setStatus('Saving…')
  }
  const save = async () => {
    saves.current += 1
    const fails = saves.current % 2 === 0
    await wait(700)
    if (fails) throw new Error('offline')
    setStatus('Saved')
  }
  const failed = () => {
    setStatus('Not saved')
    setError('Could not save. The toggle is back to its last saved state.')
  }
  return (
    <div className="stack">
      <Toggle
        className="toggle"
        pressedChangeAction={save}
        onActionError={failed}
        {...play('Toggle', { onPressedChange: started })}
      >
        Follow
      </Toggle>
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
