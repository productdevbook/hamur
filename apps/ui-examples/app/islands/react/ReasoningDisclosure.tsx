import * as React from 'react'
import { ReasoningDisclosure } from '@hamur/ui-react/reasoning-disclosure'
import { play } from './_play'

type Status = 'running' | 'done' | 'error'

const steps = [
  'Reading the question.',
  'It asks why the nightly build is slow.',
  'The log shows that the cache was not restored.',
  'The cache key includes the date, so it changes every night.',
  'A key made from the lockfile would be restored.',
  'Checking that nothing else reads the date.',
  'Writing the answer.',
]
const labels = { running: 'Thinking', done: 'Thought for', error: 'Stopped after' }

export default function ReasoningDisclosureExample() {
  const [run, setRun] = React.useState(0)
  const [status, setStatus] = React.useState<Status>('done')
  const [written, setWritten] = React.useState(steps.length)
  const timer = React.useRef<ReturnType<typeof setInterval> | null>(null)
  const stop = () => {
    if (timer.current !== null) clearInterval(timer.current)
  }
  React.useEffect(() => stop, [])

  function start(outcome: Status) {
    stop()
    const last = outcome === 'error' ? 4 : steps.length
    let count = 0
    setRun((current) => current + 1)
    setStatus('running')
    setWritten(0)
    timer.current = setInterval(() => {
      count += 1
      setWritten(count)
      if (count === last) {
        stop()
        setStatus(outcome)
      }
    }, 700)
  }

  return (
    <div className="stack">
      <ReasoningDisclosure.Root
        key={run}
        className="reasoning-box"
        status={status}
        duration={run === 0 ? 12000 : undefined}
        {...play('Root')}
      >
        <ReasoningDisclosure.Trigger className="reasoning-trigger" {...play('Trigger')}>
          <span className="reasoning-label">{labels[status]}</span>{' '}
          <ReasoningDisclosure.Time className="reasoning-time" {...play('Time')} />
        </ReasoningDisclosure.Trigger>
        <ReasoningDisclosure.Panel className="reasoning-panel" {...play('Panel')}>
          <ReasoningDisclosure.Viewport className="reasoning-viewport" {...play('Viewport')}>
            {steps.slice(0, written).map((step) => (
              <p key={step} className="reasoning-step">
                {step}
              </p>
            ))}
          </ReasoningDisclosure.Viewport>
        </ReasoningDisclosure.Panel>
        <ReasoningDisclosure.Status {...play('Status')} />
      </ReasoningDisclosure.Root>
      <div className="row">
        <button type="button" className="button" onClick={() => start('done')}>
          Run
        </button>
        <button type="button" className="button" onClick={() => start('error')}>
          Run and fail
        </button>
      </div>
    </div>
  )
}
