import { Slider } from '@hamur/ui-react/slider'

export default function SliderVerticalExample() {
  return (
    <Slider.Root orientation="vertical" defaultValue={35}>
      <Slider.Control className="slider-control">
        <Slider.Track className="slider-track">
          <Slider.Indicator className="slider-indicator" />
          <Slider.Thumb aria-label="Volume" className="slider-thumb" />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  )
}
