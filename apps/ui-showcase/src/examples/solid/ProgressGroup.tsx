import { createSignal, For } from 'solid-js'
import { ProgressGroup } from '@hamur/ui-solid/progress-group'
import { play } from '../play'

const stages = ['Upload', 'Process', 'Publish']
const steps = [
  [20, 0, 0],
  [40, 0, 0],
  [40, 20, 0],
  [40, 35, 0],
  [40, 35, 15],
  [40, 35, 25],
]

export default function ProgressGroupExample() {
  const [step, setStep] = createSignal(0)
  return (
    <div class="stack">
      <ProgressGroup.Root class="range" value={steps[step()]} {...play('Root')}>
        <div class="range-head">
          <ProgressGroup.Label {...play('Label')}>Publishing the video</ProgressGroup.Label>
          <ProgressGroup.Value class="muted" {...play('Value')} />
        </div>
        <ProgressGroup.Track class="range-track range-group-track" {...play('Track')}>
          <For each={stages}>
            {(_, index) => (
              <ProgressGroup.Indicator
                class="range-group-fill"
                index={index()}
                {...play('Indicator')}
              />
            )}
          </For>
        </ProgressGroup.Track>
        <div class="range-group-legend">
          <For each={stages}>
            {(stage, index) => (
              <ProgressGroup.Item class="range-group-item" index={index()} {...play('Item')}>
                <ProgressGroup.ItemLabel {...play('ItemLabel')}>{stage}</ProgressGroup.ItemLabel>
                <ProgressGroup.ItemValue class="muted" {...play('ItemValue')} />
              </ProgressGroup.Item>
            )}
          </For>
        </div>
      </ProgressGroup.Root>
      <div class="row">
        <button
          type="button"
          class="button"
          onClick={() => setStep((current) => Math.min(steps.length - 1, current + 1))}
        >
          Next step
        </button>
        <button type="button" class="button" onClick={() => setStep(0)}>
          Reset
        </button>
      </div>
    </div>
  )
}
