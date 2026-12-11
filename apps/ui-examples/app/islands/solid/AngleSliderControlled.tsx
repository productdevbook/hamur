import { createSignal, For } from 'solid-js'
import { AngleSlider } from '@hamur/ui-solid/angle-slider'

const directions = [0, 45, 90, 135, 180, 225, 270, 315]

export default function AngleSliderControlledExample() {
  const [value, setValue] = createSignal(225)
  const [reason, setReason] = createSignal('none')
  return (
    <div class="stack">
      <AngleSlider.Root
        class="angle-slider"
        value={value()}
        step={5}
        onValueChange={(next, details) => {
          setValue(next)
          setReason(details.reason)
        }}
      >
        <AngleSlider.Label>Wind direction</AngleSlider.Label>
        <AngleSlider.Control class="angle-slider-control">
          <AngleSlider.Indicator class="angle-slider-indicator" />
          <For each={directions}>
            {(direction) => <AngleSlider.Marker class="angle-slider-marker" value={direction} />}
          </For>
          <AngleSlider.Value class="angle-slider-value" />
          <AngleSlider.Thumb class="slider-thumb angle-slider-thumb" />
        </AngleSlider.Control>
      </AngleSlider.Root>
      <p class="muted angle-slider-log">
        value {value()} · reason {reason()}
      </p>
      <button type="button" class="button" onClick={() => setValue(0)}>
        Point north
      </button>
    </div>
  )
}
