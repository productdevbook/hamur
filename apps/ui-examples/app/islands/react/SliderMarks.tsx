import { Slider } from '@hamur/ui-react/slider'

const MIN = 0
const MAX = 100
const MARKS = [0, 25, 50, 75, 100]

export default function SliderMarksExample() {
  return (
    <Slider.Root className="slider" defaultValue={40} min={MIN} max={MAX}>
      <Slider.Control className="slider-control">
        <Slider.Track className="slider-track">
          <Slider.Indicator className="slider-indicator" />
          {MARKS.map((mark) => (
            <div
              key={mark}
              aria-hidden
              className="slider-mark"
              style={{ left: `${valueToPercent(mark)}%` }}
            />
          ))}
          <Slider.Thumb aria-label="Volume" className="slider-thumb" />
        </Slider.Track>
      </Slider.Control>
      <div className="slider-mark-labels" aria-hidden>
        {MARKS.map((mark) => (
          <span
            key={mark}
            className="slider-mark-label"
            style={{ left: `${valueToPercent(mark)}%` }}
          >
            {mark}
          </span>
        ))}
      </div>
    </Slider.Root>
  )
}

function valueToPercent(value: number) {
  return ((value - MIN) / (MAX - MIN)) * 100
}
