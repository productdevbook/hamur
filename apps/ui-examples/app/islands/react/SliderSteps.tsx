import { Slider } from '@hamur/ui-react/slider'

export default function SliderStepsExample() {
  return (
    <Slider.Root
      className="slider"
      defaultValue={400}
      min={100}
      max={900}
      step={100}
      largeStep={200}
    >
      <div className="slider-head">
        <Slider.Label>Font weight</Slider.Label>
        <Slider.Value className="muted" />
      </div>
      <Slider.Control className="slider-control">
        <Slider.Track className="slider-track">
          <Slider.Indicator className="slider-indicator" />
          <Slider.Thumb className="slider-thumb" />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  )
}
