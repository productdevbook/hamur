import { AngleSlider } from '@hamur/ui-react/angle-slider'
import { play } from './_play'

const ticks = Array.from({ length: 12 }, (_, index) => index * 30)

export default function AngleSliderExample() {
  return (
    <AngleSlider.Root className="angle-slider" defaultValue={120} {...play('Root')}>
      <AngleSlider.Label {...play('Label')}>Rotation</AngleSlider.Label>
      <AngleSlider.Control className="angle-slider-control" {...play('Control')}>
        <AngleSlider.Indicator className="angle-slider-indicator" {...play('Indicator')} />
        {ticks.map((value) => (
          <AngleSlider.Marker
            key={value}
            className="angle-slider-marker"
            value={value}
            {...play('Marker')}
          />
        ))}
        <AngleSlider.Value className="angle-slider-value" {...play('Value')} />
        <AngleSlider.Thumb className="slider-thumb angle-slider-thumb" {...play('Thumb')} />
      </AngleSlider.Control>
    </AngleSlider.Root>
  )
}
