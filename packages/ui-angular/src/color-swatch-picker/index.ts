import type { ChangeEventDetails, ColorSwatchPickerChangeReason } from '@hamur/ui-core'
import { ColorSwatchPickerItem, ColorSwatchPickerRoot } from './parts'

export { ColorSwatchPickerItem, ColorSwatchPickerRoot }
export type { ColorSwatchPickerItemState, ColorSwatchPickerRootState } from './parts'

export type ColorSwatchPickerRootChangeEventReason = ColorSwatchPickerChangeReason
export type ColorSwatchPickerRootChangeEventDetails =
  ChangeEventDetails<ColorSwatchPickerRootChangeEventReason>

/** `valueChange`: the checked item's `value`. */
export interface ColorSwatchPickerValueChangeEvent {
  value: string | null
  details: ColorSwatchPickerRootChangeEventDetails
}

/** Every part of the swatch picker, for `imports: [ColorSwatchPicker]`. */
export const ColorSwatchPicker = [ColorSwatchPickerRoot, ColorSwatchPickerItem] as const
