import { For } from 'solid-js'
import { AngleSlider } from '@hamur/ui-solid/angle-slider'
import { play } from './_play'

const ticks = Array.from({ length: 12 }, (_, index) => index * 30)

export default function AngleSliderExample() {
  return (
    <AngleSlider.Root class="angle-slider" defaultValue={120} {...play('Root')}>
      <AngleSlider.Label {...play('Label')}>Rotation</AngleSlider.Label>
      <AngleSlider.Control class="angle-slider-control" {...play('Control')}>
        <AngleSlider.Indicator class="angle-slider-indicator" {...play('Indicator')} />
        <For each={ticks}>
          {(value) => (
            <AngleSlider.Marker class="angle-slider-marker" value={value} {...play('Marker')} />
          )}
        </For>
        <AngleSlider.Value class="angle-slider-value" {...play('Value')} />
        <AngleSlider.Thumb class="slider-thumb angle-slider-thumb" {...play('Thumb')} />
      </AngleSlider.Control>
    </AngleSlider.Root>
  )
}
