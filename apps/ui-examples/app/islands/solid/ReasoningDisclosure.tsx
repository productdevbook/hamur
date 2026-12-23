import { createSignal, For, onCleanup, Show } from 'solid-js'
import { ReasoningDisclosure } from '@hamur/ui-solid/reasoning-disclosure'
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
  const [run, setRun] = createSignal(1)
  const [status, setStatus] = createSignal<Status>('done')
  const [written, setWritten] = createSignal(steps.length)
  let timer: ReturnType<typeof setInterval> | undefined
  onCleanup(() => clearInterval(timer))

  function start(outcome: Status) {
    clearInterval(timer)
    const last = outcome === 'error' ? 4 : steps.length
    setRun(run() + 1)
    setStatus('running')
    setWritten(0)
    timer = setInterval(() => {
      setWritten(written() + 1)
      if (written() === last) {
        clearInterval(timer)
        setStatus(outcome)
      }
    }, 700)
  }

  return (
    <div class="stack">
      <Show when={run()} keyed>
        {(current) => (
          <ReasoningDisclosure.Root
            class="reasoning-box"
            status={status()}
            duration={current === 1 ? 12000 : undefined}
            {...play('Root')}
          >
            <ReasoningDisclosure.Trigger class="reasoning-trigger" {...play('Trigger')}>
              <span class="reasoning-label">{labels[status()]}</span>{' '}
              <ReasoningDisclosure.Time class="reasoning-time" {...play('Time')} />
            </ReasoningDisclosure.Trigger>
            <ReasoningDisclosure.Panel class="reasoning-panel" {...play('Panel')}>
              <ReasoningDisclosure.Viewport class="reasoning-viewport" {...play('Viewport')}>
                <For each={steps.slice(0, written())}>
                  {(step) => <p class="reasoning-step">{step}</p>}
                </For>
              </ReasoningDisclosure.Viewport>
            </ReasoningDisclosure.Panel>
            <ReasoningDisclosure.Status {...play('Status')} />
          </ReasoningDisclosure.Root>
        )}
      </Show>
      <div class="row">
        <button type="button" class="button" onClick={() => start('done')}>
          Run
        </button>
        <button type="button" class="button" onClick={() => start('error')}>
          Run and fail
        </button>
      </div>
    </div>
  )
}
