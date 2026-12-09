import { Slider } from '@hamur/ui-solid/slider'
import { play } from '../play'

export default function SliderExample() {
  return (
    <div class="stack">
      <Slider.Root class="slider" defaultValue={30} {...play('Root')}>
        <div class="slider-head">
          <Slider.Label {...play('Label')}>Volume</Slider.Label>
          <Slider.Value class="muted" {...play('Value')} />
        </div>
        <Slider.Control class="slider-control" {...play('Control')}>
          <Slider.Track class="slider-track" {...play('Track')}>
            <Slider.Indicator class="slider-indicator" {...play('Indicator')} />
            <Slider.Thumb class="slider-thumb" aria-label="Volume" {...play('Thumb')} />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
      <Slider.Root
        class="slider"
        defaultValue={[20, 60]}
        minStepsBetweenValues={5}
        {...play('Root')}
      >
        <div class="slider-head">
          <Slider.Label {...play('Label')}>Price range</Slider.Label>
          <Slider.Value class="muted" {...play('Value')} />
        </div>
        <Slider.Control class="slider-control" {...play('Control')}>
          <Slider.Track class="slider-track" {...play('Track')}>
            <Slider.Indicator class="slider-indicator" {...play('Indicator')} />
            <Slider.Thumb
              class="slider-thumb"
              index={0}
              aria-label="Minimum price"
              {...play('Thumb')}
            />
            <Slider.Thumb
              class="slider-thumb"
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
