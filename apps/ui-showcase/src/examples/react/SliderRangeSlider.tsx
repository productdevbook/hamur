import { Slider } from '@hamur/ui-react/slider'

export default function SliderRangeSliderExample() {
  return (
    <Slider.Root className="slider" defaultValue={[25, 45]}>
      <Slider.Control className="slider-control">
        <Slider.Track className="slider-track">
          <Slider.Indicator className="slider-indicator" />
          <Slider.Thumb index={0} aria-label="Minimum value" className="slider-thumb" />
          <Slider.Thumb index={1} aria-label="Maximum value" className="slider-thumb" />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  )
}
