import {
  WheelPicker,
  WheelPickerColumn,
  WheelPickerColumnLabel,
  WheelPickerIndicator,
  WheelPickerItem,
} from '@hamur/ui/solid/wheel-picker'

const hours = ['07', '08', '09', '10', '11', '12', '13']
const minutes = ['00', '10', '20', '30', '40', '50']
export default function WheelPickerDemo() {
  return (
    <WheelPicker aria-label="Start time" class="w-56 max-w-full">
      <div class="flex">
        <WheelPickerColumnLabel>Hour</WheelPickerColumnLabel>
        <WheelPickerColumnLabel>Minute</WheelPickerColumnLabel>
      </div>
      <div class="relative flex">
        <WheelPickerIndicator />
        <WheelPickerColumn renderBeforeHydration items={hours} defaultValue="10">
          {(item: string) => <WheelPickerItem value={item}>{item}</WheelPickerItem>}
        </WheelPickerColumn>
        <WheelPickerColumn renderBeforeHydration items={minutes} defaultValue="30">
          {(item: string) => <WheelPickerItem value={item}>{item}</WheelPickerItem>}
        </WheelPickerColumn>
      </div>
    </WheelPicker>
  )
}
