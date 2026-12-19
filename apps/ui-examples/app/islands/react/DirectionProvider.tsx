import { DirectionProvider } from '@hamur/ui-react/direction-provider'
import { Slider } from '@hamur/ui-react/slider'
import { play } from './_play'

export default function DirectionProviderExample() {
  return (
    <DirectionProvider direction="rtl" {...play('DirectionProvider')}>
      <div dir="rtl" className="stack">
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
        <p className="muted">ArrowLeft raises the value and the fill starts at the right edge.</p>
      </div>
    </DirectionProvider>
  )
}
