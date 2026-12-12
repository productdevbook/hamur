import type { Snippet } from 'svelte'
import type {
  DateFieldLabels,
  DateFieldSegmentRole,
  FieldParts,
  TimeGranularity,
  TimePickerColumnType,
  TimePickerLabels,
  TimeRange,
  TimeString,
} from '@hamur/ui-core'
import type {
  TimePickerListboxView,
  TimePickerOptionView,
} from '@hamur/ui-dom/time-picker-primitive'
import type { PartProps } from '../internals/Element.svelte'
import type { PopoverRootActions } from '../popover/types'
import type {
  DatePickerRootChangeEventDetails,
  DatePickerRootChangeEventReason,
  DatePickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason,
} from '../date-picker/types'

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
    | ((open: boolean, details: TimePickerRootOpenChangeEventDetails) => void)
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
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
  children?: Snippet | undefined
}

export interface TimePickerRootProps extends TimePickerRootBaseProps {
  /** The time, `null` for none. Use when controlled. */
  value?: TimeString | null | undefined
  /** The time when initially rendered. Use when uncontrolled. */
  defaultValue?: TimeString | null | undefined
  /**
   * Event handler called when the time changes: a complete time, or `null`. Called for the field
   * (`type`, `step`, `paste`, `clear`, `blur`), the List and the Columns (`item-press`, `keyboard`)
   * and a preset (`item-press`). Never called with a partial value.
   */
  onValueChange?:
    | ((value: TimeString | null, details: TimePickerRootChangeEventDetails) => void)
    | undefined
  /** The autofill hint of the field. */
  autoComplete?: string | undefined
}

export interface TimeRangePickerRootProps extends TimePickerRootBaseProps {
  /** The range, `null` for none. Use when controlled. */
  value?: TimeRange | null | undefined
  /** The range when initially rendered. Use when uncontrolled. */
  defaultValue?: TimeRange | null | undefined
  /**
   * Event handler called when the range changes: a complete range, or `null` when a committed
   * range loses an end or its end falls before its start. Never called with a partial range.
   */
  onValueChange?:
    | ((value: TimeRange | null, details: TimePickerRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether an end at or before the start is on the next day (a night shift). Without it such an
   * end is invalid.
   * @default false
   */
  overnight?: boolean | undefined
}

export type TimePickerListData = TimePickerListboxView

export interface TimePickerListState {
  /** Whether no time can be chosen. */
  empty: boolean
}

export interface TimePickerListProps extends Omit<
  PartProps<TimePickerListState, HTMLDivElement>,
  'children'
> {
  /**
   * The step between times, in seconds, counted from `min` (else midnight).
   * @default 1800
   */
  step?: number | undefined
  /**
   * Whether times that cannot be chosen are left out instead of shown unavailable.
   * @default false
   */
  hideUnavailable?: boolean | undefined
  /** The options to render, given the options and whether the list is empty. */
  children?: Snippet<[TimePickerListData]> | undefined
}

export interface TimePickerOptionState {
  /** Whether the option is the value, or the field's part. */
  selected: boolean
  /** Whether the option holds the tab stop. */
  highlighted: boolean
  /** Whether the option cannot be chosen. */
  unavailable: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface TimePickerOptionProps extends Omit<
  PartProps<TimePickerOptionState, HTMLDivElement>,
  'children'
> {
  /** The option to render, from the `List` or `Column` children. */
  option: TimePickerOptionView
  children?: Snippet<[TimePickerOptionState & { option: TimePickerOptionView }]> | undefined
}

export interface TimePickerColumnsState {}

export interface TimePickerColumnsProps extends PartProps<TimePickerColumnsState, HTMLDivElement> {}

export interface TimePickerColumnState {
  /** The segment the column lists. */
  type: TimePickerColumnType
}

export interface TimePickerColumnProps extends Omit<
  PartProps<TimePickerColumnState, HTMLDivElement>,
  'children'
> {
  /** The segment the column lists. */
  type: TimePickerColumnType
  /** The step between values. The segment's arrow-key increment by default (from the Root's `step`). */
  step?: number | undefined
  /**
   * Whether values that cannot be chosen are left out instead of shown unavailable.
   * @default false
   */
  hideUnavailable?: boolean | undefined
  /** The options to render, given the options. */
  children?: Snippet<[TimePickerListData]> | undefined
}

export interface TimePickerColumnLabelState {
  /** The column the label names. */
  type: TimePickerColumnType
}

export interface TimePickerColumnLabelProps extends PartProps<
  TimePickerColumnLabelState,
  HTMLDivElement
> {
  /** The column the label names. */
  type: TimePickerColumnType
}
