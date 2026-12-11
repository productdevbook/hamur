import { Slider } from '@hamur/ui-solid/slider'

export default function SliderStepsExample() {
  return (
    <Slider.Root class="slider" defaultValue={400} min={100} max={900} step={100} largeStep={200}>
      <div class="slider-head">
        <Slider.Label>Font weight</Slider.Label>
        <Slider.Value class="muted" />
      </div>
      <Slider.Control class="slider-control">
        <Slider.Track class="slider-track">
          <Slider.Indicator class="slider-indicator" />
          <Slider.Thumb class="slider-thumb" />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  )
}
