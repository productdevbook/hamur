import type { Snippet } from 'svelte'
import type {
  CalendarLabels,
  CalendarView,
  ChangeEventDetails,
  DateFieldLabels,
  DateFieldSegmentRole,
  DatePickerLabels,
  DatePickerUnitPreset,
  DateString,
  FieldParts,
  MonthString,
  YearString,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element.svelte'
import type { DateFieldRootState } from '../date-field/types'
import type { CalendarRootState } from '../calendar/types'
import type { PopoverChangeEventDetails } from '../popover/context'
import type {
  PopoverPopupProps,
  PopoverPopupState,
  PopoverPositionerProps,
  PopoverPositionerState,
  PopoverRootActions,
  PopoverTriggerState,
} from '../popover/types'

export type DatePickerRootChangeEventReason =
  | 'type'
  | 'step'
  | 'paste'
  | 'clear'
  | 'blur'
  | 'pointer'
  | 'keyboard'
  | 'item-press'

export type DatePickerRootChangeEventDetails = ChangeEventDetails<DatePickerRootChangeEventReason>

export type DatePickerVisibleMonthChangeEventDetails = ChangeEventDetails<
  'pointer' | 'keyboard' | 'none'
>

export type DatePickerVisibleYearChangeEventDetails = ChangeEventDetails<
  'pointer' | 'keyboard' | 'none'
>

export type DatePickerViewChangeEventDetails = ChangeEventDetails<'pointer' | 'keyboard' | 'none'>

/** The reasons of a month or year picker: DatePicker's, and `'none'` for the form's reset. */
export type DatePickerUnitChangeEventReason = DatePickerRootChangeEventReason | 'none'

export type DatePickerUnitChangeEventDetails = ChangeEventDetails<DatePickerUnitChangeEventReason>

/** The labels of the picker, the field and the calendar, merged. */
export type DatePickerAllLabels = Partial<DatePickerLabels & DateFieldLabels & CalendarLabels>

export type DatePickerRootOpenChangeEventReason =
  | 'trigger-press'
  | 'outside-press'
  | 'escape-key'
  | 'close-press'
  | 'focus-out'
  | 'imperative-action'
  | 'item-press'
  | 'keyboard'
  | 'none'

export type DatePickerRootOpenChangeEventDetails = PopoverChangeEventDetails & {
  reason: DatePickerRootOpenChangeEventReason
}

/** The props the two pickers share. The value types differ and are added by each Root. */
export interface DatePickerRootBaseProps {
  /** Whether the popup is open. Use when controlled. */
  open?: boolean | undefined
  /**
   * Whether the popup is initially open. Use when uncontrolled.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the popup opens or closes. The reasons are the Popover's, plus
   * `'item-press'` (a day or a preset closed it) and `'keyboard'` (Alt+Down on a segment opened it).
   */
  onOpenChange?:
    | ((open: boolean, details: DatePickerRootOpenChangeEventDetails) => void)
    | undefined
  /** Event handler called after any animations complete when the popup opens or closes. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /** A ref to imperative actions: `unmount` and `close`. */
  actionsRef?: { current: PopoverRootActions | null } | undefined
  /**
   * Whether the rest of the page is inert while the popup is open. `'trap-focus'` traps focus and
   * leaves the page interactive. The default keeps the field usable beside the open calendar.
   * @default false
   */
  modal?: boolean | 'trap-focus' | undefined
  /**
   * Whether choosing a day (the second end of a range) or a preset closes the popup.
   * @default true
   */
  closeOnSelect?: boolean | undefined
  /** The earliest date that can be chosen. A typed date before it is invalid. */
  min?: DateString | undefined
  /** The latest date that can be chosen. A typed date after it is invalid. */
  max?: DateString | undefined
  /**
   * Whether a date cannot be chosen but can hold focus. `anchor` is the pending start of a range,
   * `null` otherwise. A typed date for which it returns `true` is invalid.
   */
  isDateUnavailable?: ((date: DateString, anchor: DateString | null) => boolean) | undefined
  /** Whether a date is skipped by navigation and cannot be chosen. */
  isDateDisabled?: ((date: DateString) => boolean) | undefined
  /**
   * The BCP 47 locale of the field and the calendar.
   * @default 'en-US'
   */
  locale?: string | undefined
  /** The first day of the week, 0 (Sunday) to 6. The locale's by default. */
  firstDayOfWeek?: number | undefined
  /**
   * The first visible month. Use when controlled. It resets to the value's month each time the
   * popup opens, and follows the field while it is typed.
   */
  visibleMonth?: MonthString | DateString | null | undefined
  /** Event handler called when the visible month changes. */
  onVisibleMonthChange?:
    | ((month: MonthString, details: DatePickerVisibleMonthChangeEventDetails) => void)
    | undefined
  /**
   * How many months are visible.
   * @default 1
   */
  visibleMonths?: number | undefined
  /**
   * Whether Previous and Next move by the visible months or by one.
   * @default 'visible'
   */
  pageBehavior?: 'visible' | 'single' | undefined
  /**
   * Whether every month shows six weeks.
   * @default false
   */
  fixedWeeks?: boolean | undefined
  /** The date of today, for the calendar and the presets. Read from the clock after mount when missing. */
  today?: DateString | undefined
  /** The time zone that decides what today is, when `today` is not given. */
  timeZone?: string | undefined
  /**
   * The texts the picker, the field and the calendar add (the trigger and popup names, the Close
   * label, the segment names, the calendar's buttons), each overridable.
   */
  labels?: DatePickerAllLabels | undefined
  /** Whether the day, month and hour show a leading zero. The locale's own pattern by default. */
  forceLeadingZeros?: boolean | undefined
  /** The value an empty segment takes on its first Up or Down press. Today by default. */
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
  /** Event handler called when the segments change while no complete value exists. */
  onIncompleteChange?: ((parts: FieldParts, details: any) => void) | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the value. The trigger is `aria-disabled` and
   * the popup does not open; use `Calendar` inline to browse.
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
   * Identifies the field when a form is submitted. The value is `YYYY-MM-DD`; a range submits
   * `name-start` and `name-end`.
   */
  name?: string | undefined
  /** Identifies the form that owns the hidden inputs. */
  form?: string | undefined
  /** A ref to access the hidden input of the (start) field. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
  children?: Snippet | undefined
}

/** The view props of DatePicker and DateRangePicker, passed to their calendar. */
export interface DatePickerRootViewProps {
  /** The view the calendar shows. Use when controlled. */
  view?: CalendarView | undefined
  /**
   * The view the calendar shows when the popup opens, and returns to after it closes. Use when
   * uncontrolled.
   * @default 'day'
   */
  defaultView?: CalendarView | undefined
  /**
   * Event handler called when the view changes: a ViewTrigger press, a press on a month or a
   * year, or the return to `defaultView` after the popup closed (reason `'none'`).
   */
  onViewChange?:
    | ((view: CalendarView, details: DatePickerViewChangeEventDetails) => void)
    | undefined
  /** The views the user can reach, in any order. It must contain `'day'`. */
  views?: readonly CalendarView[] | undefined
  /**
   * The number of cells in a row of the month and year views.
   * @default 4
   */
  columns?: number | undefined
  /**
   * The number of years the year view shows.
   * @default 12
   */
  yearsPerPage?: number | undefined
}

/** The props the month and year pickers share. */
export interface DatePickerUnitRootBaseProps extends Omit<
  DatePickerRootBaseProps,
  | 'min'
  | 'max'
  | 'isDateUnavailable'
  | 'isDateDisabled'
  | 'firstDayOfWeek'
  | 'visibleMonth'
  | 'onVisibleMonthChange'
  | 'visibleMonths'
  | 'pageBehavior'
  | 'fixedWeeks'
  | 'today'
  | 'name'
> {
  /**
   * The earliest value that can be chosen: a date, a month or a year. A typed value before it is
   * invalid.
   */
  min?: DateString | MonthString | YearString | undefined
  /**
   * The latest value that can be chosen: a date, a month or a year. A typed value after it is
   * invalid.
   */
  max?: DateString | MonthString | YearString | undefined
  /**
   * The date of today, for the calendar and the presets. Read from the clock after mount when
   * missing.
   */
  today?: DateString | MonthString | undefined
  /**
   * The first visible year (a year picker's first year of the page). Use when controlled. It
   * resets to the value's each time the popup opens, and follows the field while it is typed.
   */
  visibleYear?: YearString | null | undefined
  /** The first visible year when initially rendered. The value's, else today's. */
  defaultVisibleYear?: YearString | undefined
  /** Event handler called when the visible year changes. */
  onVisibleYearChange?:
    | ((year: YearString, details: DatePickerVisibleYearChangeEventDetails) => void)
    | undefined
  /**
   * The number of cells in a row of the calendar's grids.
   * @default 4
   */
  columns?: number | undefined
  /**
   * The number of years a year grid shows.
   * @default 12
   */
  yearsPerPage?: number | undefined
  /**
   * Identifies the field when a form is submitted. A range submits `name-start` and `name-end`.
   */
  name?: string | undefined
}

export interface DatePickerRootProps extends DatePickerRootBaseProps, DatePickerRootViewProps {
  /** The date, `null` for none. Use when controlled. */
  value?: DateString | null | undefined
  /** The date when initially rendered. Use when uncontrolled. */
  defaultValue?: DateString | null | undefined
  /**
   * Event handler called when the date changes: a complete, real date, or `null`. Called for the
   * field (`type`, `step`, `paste`, `clear`, `blur`), the calendar (`pointer`, `keyboard`) and a
   * preset (`item-press`). Never called with a partial value.
   */
  onValueChange?:
    | ((value: DateString | null, details: DatePickerRootChangeEventDetails) => void)
    | undefined
  /**
   * `'bday'` gives the segments the `bday-day`, `bday-month` and `bday-year` autocomplete tokens.
   * @default 'off'
   */
  autoComplete?: 'off' | 'bday' | undefined
}

export type DatePickerControlState = DateFieldRootState

export interface DatePickerControlProps extends PartProps<DateFieldRootState, HTMLDivElement> {
  id?: string | undefined
}

export interface DatePickerTriggerState extends PopoverTriggerState {}

export interface DatePickerTriggerProps extends PartProps<
  DatePickerTriggerState,
  HTMLButtonElement
> {
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  /** The id of the trigger. */
  id?: string | undefined
}

export interface DatePickerPopupState extends PopoverPopupState {}

export interface DatePickerPopupProps extends PopoverPopupProps {}

export interface DatePickerPositionerState extends PopoverPositionerState {}

export interface DatePickerPositionerProps extends PopoverPositionerProps {}

export type DatePickerCalendarState = CalendarRootState

export interface DatePickerCalendarProps extends PartProps<CalendarRootState, HTMLDivElement> {
  id?: string | undefined
}

export interface DatePickerPresetState {
  /** Whether the preset equals the current value. */
  selected: boolean
  /** Whether the preset is disabled. */
  disabled: boolean
}

export interface DatePickerPresetProps extends PartProps<DatePickerPresetState, HTMLButtonElement> {
  /**
   * The value the preset sets, in the picker's unit: a date (`'2026-11-07'`), a month (`'2026-11'`)
   * or a year (`'2026'`), a range of that unit (`{ start, end }`), or a function of today, which it
   * receives in that unit, that returns one. A function preset is disabled until today is known.
   */
  value: DatePickerUnitPreset
  /**
   * Whether the preset is disabled.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`.
   * @default true
   */
  nativeButton?: boolean | undefined
}
