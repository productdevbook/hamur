import { For } from 'solid-js'
import { ColorSwatchPicker, ColorSwatchPickerItem } from '@/components/ui/color-swatch-picker'

const colors = ['#ef4444', '#f59e0b', '#22c55e', '#3366ff', '#8b5cf6', '#ec4899']

// shadcn has no Color Swatch Picker; the content follows the headless Color Swatch Picker's demo.
export default function ColorSwatchPickerDemo() {
  return (
    <ColorSwatchPicker aria-label="Palette" defaultValue="#3366ff">
      <For each={colors}>{(color) => <ColorSwatchPickerItem value={color} />}</For>
    </ColorSwatchPicker>
  )
}
