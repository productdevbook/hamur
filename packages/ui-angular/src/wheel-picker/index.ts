import { WheelPickerColumn, WheelPickerItem } from './column'
import { WheelPickerColumnLabel, WheelPickerIndicator, WheelPickerRoot } from './parts'

export {
  WheelPickerColumn,
  WheelPickerColumnLabel,
  WheelPickerIndicator,
  WheelPickerItem,
  WheelPickerRoot,
}
export type {
  WheelPickerColumnLabelState,
  WheelPickerIndicatorState,
  WheelPickerRootState,
} from './parts'
export type { WheelPickerColumnState, WheelPickerItemState } from './column'
export type { WheelPickerActions as WheelPickerRootActions } from '@hamur/ui-dom/wheel-picker'

/** Every part of the wheel picker, for `imports: [WheelPicker]`. */
export const WheelPicker = [
  WheelPickerRoot,
  WheelPickerColumnLabel,
  WheelPickerColumn,
  WheelPickerItem,
  WheelPickerIndicator,
] as const
