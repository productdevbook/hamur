import { Slider } from '@hamur/ui-react/slider'
import { play } from '../play'

export default function SliderExample() {
  return (
    <div className="stack">
      <Slider.Root className="slider" defaultValue={30} {...play('Root')}>
        <div className="slider-head">
          <Slider.Label {...play('Label')}>Volume</Slider.Label>
          <Slider.Value className="muted" {...play('Value')} />
        </div>
        <Slider.Control className="slider-control" {...play('Control')}>
          <Slider.Track className="slider-track" {...play('Track')}>
            <Slider.Indicator className="slider-indicator" {...play('Indicator')} />
            <Slider.Thumb className="slider-thumb" aria-label="Volume" {...play('Thumb')} />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
      <Slider.Root
        className="slider"
        defaultValue={[20, 60]}
        minStepsBetweenValues={5}
        {...play('Root')}
      >
        <div className="slider-head">
          <Slider.Label {...play('Label')}>Price range</Slider.Label>
          <Slider.Value className="muted" {...play('Value')} />
        </div>
        <Slider.Control className="slider-control" {...play('Control')}>
          <Slider.Track className="slider-track" {...play('Track')}>
            <Slider.Indicator className="slider-indicator" {...play('Indicator')} />
            <Slider.Thumb
              className="slider-thumb"
              index={0}
              aria-label="Minimum price"
              {...play('Thumb')}
            />
            <Slider.Thumb
              className="slider-thumb"
              index={1}
              aria-label="Maximum price"
              {...play('Thumb')}
            />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
    </div>
  )
}
