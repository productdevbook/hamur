import {
  AngleSlider,
  AngleSliderControl,
  AngleSliderIndicator,
  AngleSliderLabel,
  AngleSliderMarker,
  AngleSliderThumb,
  AngleSliderValue,
} from '@/components/ui/angle-slider'

const ticks = Array.from({ length: 12 }, (_, index) => index * 30)

export default function AngleSliderDemo() {
  return (
    <AngleSlider defaultValue={120}>
      <AngleSliderLabel>Rotation</AngleSliderLabel>
      <AngleSliderControl>
        <AngleSliderIndicator />
        {ticks.map((value) => (
          <AngleSliderMarker key={value} value={value} />
        ))}
        <AngleSliderValue />
        <AngleSliderThumb />
      </AngleSliderControl>
    </AngleSlider>
  )
}
