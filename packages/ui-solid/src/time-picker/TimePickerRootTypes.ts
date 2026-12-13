import type {
  DateFieldLabels,
  DateFieldSegmentRole,
  FieldParts,
  TimeGranularity,
  TimePickerLabels,
  TimeString,
} from '@hamur/ui-core'
import type { PopoverRootActions } from '../popover/PopoverRoot'
import type { JSX } from '@solidjs/web'
import type {
  DatePickerRootChangeEventDetails,
  DatePickerRootChangeEventReason,
  DatePickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason,
} from '../date-picker/DatePickerRootTypes'

export type TimePickerRootChangeEventReason = DatePickerRootChangeEventReason
export type TimePickerRootChangeEventDetails = DatePickerRootChangeEventDetails
export type TimePickerRootOpenChangeEventReason = DatePickerRootOpenChangeEventReason
export type TimePickerRootOpenChangeEventDetails = DatePickerRootOpenChangeEventDetails

/** The labels of the picker and the field, merged. */
export type TimePickerAllLabels = Partial<TimePickerLabels & DateFieldLabels>

/** The props the two time pickers share. The value types differ and are added by each Root. */
export interface TimePickerRootBaseProps {
  /**
   * Whether the popup is open. Use when controlled.
   */
  open?: boolean | undefined
  /**
   * Whether the popup is initially open. Use when uncontrolled.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the popup opens or closes. The reasons are the Popover's, plus
   * `'item-press'` (an option or a preset closed it) and `'keyboard'` (Alt+Down on a segment opened it).
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: TimePickerRootOpenChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called after any animations complete when the popup opens or closes.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * A ref to imperative actions: `unmount` and `close`.
   */
  actionsRef?: { current: PopoverRootActions | null } | undefined
  /**
   * Whether the rest of the page is inert while the popup is open. `'trap-focus'` traps focus and
   * leaves the page interactive. The default keeps the field usable beside the open popup.
   * @default false
   */
  modal?: boolean | 'trap-focus' | undefined
  /**
   * Whether choosing a time in the List, completing the time in the last Column, or a preset closes
   * the popup.
   * @default true
   */
  closeOnSelect?: boolean | undefined
  /**
   * The earliest time that can be chosen. A `min` after `max` allows the times across midnight.
   */
  min?: TimeString | undefined
  /**
   * The latest time that can be chosen.
   */
  max?: TimeString | undefined
  /**
   * The native `step` in seconds: the segments' increments and the field's step mismatch.
   */
  step?: number | undefined
  /**
   * Whether a time cannot be chosen. Its option is unavailable and a typed time for which it
   * returns `true` is invalid.
   */
  isTimeUnavailable?: ((time: TimeString) => boolean) | undefined
  /**
   * The hour cycle: 12 (with an AM/PM segment) or 24. The locale's by default.
   */
  hourCycle?: 12 | 24 | undefined
  /**
   * The finest segment shown.
   * @default 'minute'
   */
  granularity?: TimeGranularity | undefined
  /**
   * The BCP 47 locale of the field, the options and the hour cycle.
   * @default 'en-US'
   */
  locale?: string | undefined
  /**
   * The time now, where focus starts in the popup when there is no value, and the argument of a
   * function preset. Read from the clock each time the popup opens when missing.
   */
  now?: TimeString | undefined
  /**
   * The texts the picker and the field add (the trigger, popup, list and column names, the Close
   * label, the segment names), each overridable.
   */
  labels?: TimePickerAllLabels | undefined
  /**
   * Whether the hour shows a leading zero. The locale's own pattern by default.
   */
  forceLeadingZeros?: boolean | undefined
  /**
   * The value an empty segment takes on its first Up or Down press.
   */
  placeholderValue?: string | undefined
  /**
   * Whether focus moves to the next segment when the typed number cannot get another digit.
   * @default true
   */
  autoAdvance?: boolean | undefined
  /**
   * The role of the segments. `'textbox'` drops the spinbutton value attributes.
   * @default 'spinbutton'
   */
  segmentRole?: DateFieldSegmentRole | undefined
  /**
   * Event handler called when the segments or the Columns change while no complete value exists.
   */
  onIncompleteChange?: ((parts: FieldParts, eventDetails: any) => void) | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the value. The trigger is `aria-disabled` and the
   * popup does not open.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must fill in the field before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the field is invalid.
   * @default false
   */
  invalid?: boolean | undefined
  /**
   * Identifies the field when a form is submitted. The value is `HH:mm` (with seconds when shown); a
   * range submits `name-start` and `name-end`.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden inputs.
   */
  form?: string | undefined
  /**
   * A ref to access the first segment.
   */
  inputRef?:
    | ((input: HTMLInputElement | null) => unknown)
    | { current: HTMLInputElement | null }
    | undefined
  children?: JSX.Element
}
