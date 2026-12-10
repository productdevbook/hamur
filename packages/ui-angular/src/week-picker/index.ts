import {
  WeekPickerCalendar,
  WeekPickerClose,
  WeekPickerPopup,
  WeekPickerPortal,
  WeekPickerPositioner,
  WeekPickerTrigger,
  WeekPickerValueContent,
} from './WeekPickerPopoverParts'
import { WeekPickerRoot, WeekPickerValue } from './parts'

export * from './types'
export {
  WeekPickerCalendar,
  WeekPickerClose,
  WeekPickerPopup,
  WeekPickerPortal,
  WeekPickerPositioner,
  WeekPickerTrigger,
  WeekPickerValueContent,
} from './WeekPickerPopoverParts'
export type { WeekPickerValueContentContext } from './WeekPickerPopoverParts'
export { WeekPickerRoot, WeekPickerValue } from './parts'
export type { WeekPickerValueState } from './parts'
export type { WeekPickerLabels } from '@hamur/ui-core'

/** Every part of the week picker, for `imports: [WeekPicker]`. The calendar's parts are `WeekCalendar`'s. */
export const WeekPicker = [
  WeekPickerRoot,
  WeekPickerTrigger,
  WeekPickerValue,
  WeekPickerValueContent,
  WeekPickerPortal,
  WeekPickerPositioner,
  WeekPickerPopup,
  WeekPickerCalendar,
  WeekPickerClose,
] as const
