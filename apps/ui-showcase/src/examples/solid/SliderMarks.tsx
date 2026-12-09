import { For } from 'solid-js'
import { Slider } from '@hamur/ui-solid/slider'

const MIN = 0
const MAX = 100
const MARKS = [0, 25, 50, 75, 100]

export default function SliderMarksExample() {
  return (
    <Slider.Root class="slider" defaultValue={40} min={MIN} max={MAX}>
      <Slider.Control class="slider-control">
        <Slider.Track class="slider-track">
          <Slider.Indicator class="slider-indicator" />
          <For each={MARKS}>
            {(mark) => (
              <div
                aria-hidden="true"
                class="slider-mark"
                style={{ left: `${valueToPercent(mark)}%` }}
              />
            )}
          </For>
          <Slider.Thumb aria-label="Volume" class="slider-thumb" />
        </Slider.Track>
      </Slider.Control>
      <div class="slider-mark-labels" aria-hidden="true">
        <For each={MARKS}>
          {(mark) => (
            <span class="slider-mark-label" style={{ left: `${valueToPercent(mark)}%` }}>
              {mark}
            </span>
          )}
        </For>
      </div>
    </Slider.Root>
  )
}

function valueToPercent(value: number) {
  return ((value - MIN) / (MAX - MIN)) * 100
}
