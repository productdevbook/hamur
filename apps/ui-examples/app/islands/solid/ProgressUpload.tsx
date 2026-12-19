import { createSignal, onCleanup } from 'solid-js'
import { Progress } from '@hamur/ui-solid/progress'
import { play } from './_play'

export default function ProgressUploadExample() {
  const [value, setValue] = createSignal(0)
  const [running, setRunning] = createSignal(false)
  let timer: ReturnType<typeof setInterval> | undefined
  const stop = () => {
    clearInterval(timer)
    setRunning(false)
  }
  const press = () => {
    if (running()) return stop()
    if (value() >= 100) setValue(0)
    setRunning(true)
    timer = setInterval(() => {
      const next = Math.min(100, value() + 10)
      setValue(next)
      if (next >= 100) stop()
    }, 250)
  }
  onCleanup(() => clearInterval(timer))
  return (
    <div class="stack">
      <Progress.Root class="range" value={value()} aria-label="report.pdf" {...play('Root')}>
        <div class="range-head">
          <Progress.Label {...play('Label')}>report.pdf</Progress.Label>
          <Progress.Value class="muted" {...play('Value')} />
        </div>
        <Progress.Track class="range-track" {...play('Track')}>
          <Progress.Indicator class="range-fill" {...play('Indicator')} />
        </Progress.Track>
      </Progress.Root>
      <div class="row">
        <button type="button" class="button" onClick={press}>
          {running() ? 'Pause' : value() >= 100 ? 'Restart' : value() > 0 ? 'Resume' : 'Start'}
        </button>
      </div>
      <p class="muted" role="status">
        {value() >= 100
          ? 'Upload complete'
          : running()
            ? 'Uploading…'
            : value() > 0
              ? 'Paused'
              : 'Ready to upload'}
      </p>
    </div>
  )
}
