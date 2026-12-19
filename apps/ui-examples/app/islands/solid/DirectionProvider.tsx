import { DirectionProvider } from '@hamur/ui-solid/direction-provider'
import { Slider } from '@hamur/ui-solid/slider'
import { play } from './_play'

export default function DirectionProviderExample() {
  return (
    <DirectionProvider direction="rtl" {...play('DirectionProvider')}>
      <div dir="rtl" class="stack">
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
        <p class="muted">ArrowLeft raises the value and the fill starts at the right edge.</p>
      </div>
    </DirectionProvider>
  )
}
