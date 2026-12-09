import { createSignal } from 'solid-js'
import { Progress } from '@hamur/ui-solid/progress'
import { play } from '../play'

export default function ProgressExample() {
  const [value, setValue] = createSignal<number | null>(20)
  return (
    <div class="stack">
      <Progress.Root class="range" value={value()} {...play('Root')}>
        <div class="range-head">
          <Progress.Label {...play('Label')}>Uploading</Progress.Label>
          <Progress.Value class="muted" {...play('Value')} />
        </div>
        <Progress.Track class="range-track" {...play('Track')}>
          <Progress.Indicator class="range-fill" {...play('Indicator')} />
        </Progress.Track>
      </Progress.Root>
      <div class="row">
        <button
          type="button"
          class="button"
          onClick={() => setValue((current) => Math.min(100, (current ?? 0) + 20))}
        >
          Add 20
        </button>
        <button type="button" class="button" onClick={() => setValue(null)}>
          Indeterminate
        </button>
        <button type="button" class="button" onClick={() => setValue(20)}>
          Reset
        </button>
      </div>
    </div>
  )
}
