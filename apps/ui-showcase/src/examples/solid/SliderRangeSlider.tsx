import { Slider } from '@hamur/ui-solid/slider'

export default function SliderRangeSliderExample() {
  return (
    <Slider.Root class="slider" defaultValue={[25, 45]}>
      <Slider.Control class="slider-control">
        <Slider.Track class="slider-track">
          <Slider.Indicator class="slider-indicator" />
          <Slider.Thumb index={0} aria-label="Minimum value" class="slider-thumb" />
          <Slider.Thumb index={1} aria-label="Maximum value" class="slider-thumb" />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  )
}
