import type { TimePickerOptionView } from '@hamur/ui-dom/time-picker-primitive'
import type { DatePickerRootChangeEventDetails } from '../date-picker/types'

export interface TimePickerOptionsContext {
  $implicit: TimePickerOptionView[]
  /** The options to render. */
  options: TimePickerOptionView[]
  /** Whether no time can be chosen. */
  empty: boolean
}

export type {
  DatePickerIncompleteChangeEvent as TimePickerIncompleteChangeEvent,
  DatePickerRootChangeEventDetails as TimePickerRootChangeEventDetails,
  DatePickerRootChangeEventReason as TimePickerRootChangeEventReason,
} from '../date-picker/types'

/** `valueChange`: a complete time (a complete range), or `null`. */
export interface TimePickerValueChangeEvent<Value = import('@hamur/ui-core').TimeString> {
  value: Value | null
  details: DatePickerRootChangeEventDetails
}

/** The labels of the picker and the field, merged. */
export type TimePickerAllLabels = Partial<
  import('@hamur/ui-core').TimePickerLabels & import('@hamur/ui-core').DateFieldLabels
>
