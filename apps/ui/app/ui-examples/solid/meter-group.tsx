import { For } from 'solid-js'
import {
  MeterGroup,
  MeterGroupIndicator,
  MeterGroupItem,
  MeterGroupItemLabel,
  MeterGroupItemValue,
  MeterGroupLabel,
  MeterGroupTrack,
  MeterGroupValue,
} from '@/components/ui/meter-group'

const kinds = ['Apps', 'Photos', 'System']

export default function MeterGroupDemo() {
  return (
    <MeterGroup value={[20, 35, 12]} class="w-72">
      <MeterGroupLabel>Storage Used</MeterGroupLabel>
      <MeterGroupValue />
      <MeterGroupTrack>
        <For each={kinds}>{(_, index) => <MeterGroupIndicator index={index()} />}</For>
      </MeterGroupTrack>
      <For each={kinds}>
        {(name, index) => (
          <MeterGroupItem index={index()}>
            <MeterGroupItemLabel>{name}</MeterGroupItemLabel>
            <MeterGroupItemValue />
          </MeterGroupItem>
        )}
      </For>
    </MeterGroup>
  )
}
