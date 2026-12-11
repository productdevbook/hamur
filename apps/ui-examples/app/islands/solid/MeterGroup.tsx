import { createSignal, For } from 'solid-js'
import { MeterGroup } from '@hamur/ui-solid/meter-group'
import { play } from './_play'

const kinds = ['Apps', 'Photos', 'System']

export default function MeterGroupExample() {
  const [value, setValue] = createSignal([20, 35, 12])
  const changePhotos = (by: number) =>
    setValue(([apps, photos, system]) => [
      apps,
      Math.max(0, Math.min(100 - apps - system, photos + by)),
      system,
    ])
  return (
    <div class="stack">
      <MeterGroup.Root class="range" value={value()} {...play('Root')}>
        <div class="range-head">
          <MeterGroup.Label {...play('Label')}>Storage used</MeterGroup.Label>
          <MeterGroup.Value class="muted" {...play('Value')} />
        </div>
        <MeterGroup.Track class="range-track range-group-track" {...play('Track')}>
          <For each={kinds}>
            {(_, index) => (
              <MeterGroup.Indicator
                class="range-group-fill"
                index={index()}
                {...play('Indicator')}
              />
            )}
          </For>
        </MeterGroup.Track>
        <div class="range-group-legend">
          <For each={kinds}>
            {(kind, index) => (
              <MeterGroup.Item class="range-group-item" index={index()} {...play('Item')}>
                <MeterGroup.ItemLabel {...play('ItemLabel')}>{kind}</MeterGroup.ItemLabel>
                <MeterGroup.ItemValue class="muted" {...play('ItemValue')} />
              </MeterGroup.Item>
            )}
          </For>
        </div>
      </MeterGroup.Root>
      <div class="row">
        <button type="button" class="button" onClick={() => changePhotos(-10)}>
          Delete photos
        </button>
        <button type="button" class="button" onClick={() => changePhotos(10)}>
          Import photos
        </button>
      </div>
    </div>
  )
}
