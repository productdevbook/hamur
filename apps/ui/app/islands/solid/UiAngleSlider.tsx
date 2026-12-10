import { For } from 'solid-js'
import {
  AngleSlider,
  AngleSliderControl,
  AngleSliderIndicator,
  AngleSliderLabel,
  AngleSliderMarker,
  AngleSliderThumb,
  AngleSliderValue,
} from '@hamur/ui/solid/angle-slider'

const ticks = Array.from({ length: 12 }, (_, index) => index * 30)

export default function AngleSliderDemo() {
  return (
    <AngleSlider defaultValue={120}>
      <AngleSliderLabel>Rotation</AngleSliderLabel>
      <AngleSliderControl>
        <AngleSliderIndicator />
        <For each={ticks}>{(value) => <AngleSliderMarker value={value} />}</For>
        <AngleSliderValue />
        <AngleSliderThumb />
      </AngleSliderControl>
    </AngleSlider>
  )
}
