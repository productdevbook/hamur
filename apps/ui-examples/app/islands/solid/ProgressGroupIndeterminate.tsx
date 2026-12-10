import { createSignal, For } from 'solid-js'
import { ProgressGroup } from '@hamur/ui-solid/progress-group'

const folders = ['Photos', 'Documents']

export default function ProgressGroupIndeterminateExample() {
  const [value, setValue] = createSignal<number[] | null>(null)
  return (
    <div class="stack">
      <ProgressGroup.Root class="range" value={value()}>
        <div class="range-head">
          <ProgressGroup.Label>Backing up</ProgressGroup.Label>
          <ProgressGroup.Value class="muted" />
        </div>
        <ProgressGroup.Track class="range-track range-group-track">
          <For each={folders}>
            {(_, index) => <ProgressGroup.Indicator class="range-group-fill" index={index()} />}
          </For>
        </ProgressGroup.Track>
        <div class="range-group-legend">
          <For each={folders}>
            {(folder, index) => (
              <ProgressGroup.Item class="range-group-item" index={index()}>
                <ProgressGroup.ItemLabel>{folder}</ProgressGroup.ItemLabel>
                <ProgressGroup.ItemValue class="muted" />
              </ProgressGroup.Item>
            )}
          </For>
        </div>
      </ProgressGroup.Root>
      <div class="row">
        <button type="button" class="button" onClick={() => setValue([30, 20])}>
          Finish scanning
        </button>
        <button type="button" class="button" onClick={() => setValue(null)}>
          Scan again
        </button>
      </div>
    </div>
  )
}
