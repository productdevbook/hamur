import type { Snippet } from 'svelte'
import type {
  ChangeEventDetails,
  DateString,
  MonthString,
  Week,
  WeekPickerLabels,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element.svelte'
import type { PopoverChangeEventDetails } from '../popover/context'
import type {
  PopoverCloseProps,
  PopoverPopupProps,
  PopoverPopupState,
  PopoverPositionerProps,
  PopoverPositionerState,
  PopoverRootActions,
  PopoverTriggerState,
} from '../popover/types'
import type {
  WeekCalendarRootChangeEventDetails,
  WeekCalendarRootSharedProps,
  WeekCalendarRootState,
} from '../week-calendar/types'

export type WeekPickerRootChangeEventReason = 'pointer' | 'keyboard'

export type WeekPickerRootChangeEventDetails = WeekCalendarRootChangeEventDetails

export type WeekPickerVisibleMonthChangeEventDetails = ChangeEventDetails<
  'pointer' | 'keyboard' | 'none'
>

export type WeekPickerRootOpenChangeEventReason =
  | 'trigger-press'
  | 'outside-press'
  | 'escape-key'
  | 'close-press'
  | 'focus-out'
  | 'imperative-action'
  | 'item-press'
  | 'none'

export type WeekPickerRootOpenChangeEventDetails = PopoverChangeEventDetails & {
  reason: WeekPickerRootOpenChangeEventReason
}

export interface WeekPickerRootProps extends WeekCalendarRootSharedProps {
  /**
   * The chosen week's first day, `null` for none. Any day is read as the first day of its week.
   * Use when controlled.
   */
  value?: DateString | null | undefined
  /** The chosen week when initially rendered. Use when uncontrolled. */
  defaultValue?: DateString | null | undefined
  /** Event handler called when a week is chosen, with its first day. */
  onValueChange?:
    | ((value: DateString | null, details: WeekPickerRootChangeEventDetails) => void)
    | undefined
  /** Whether the popup is open. Use when controlled. */
  open?: boolean | undefined
  /**
   * Whether the popup is initially open. Use when uncontrolled.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /** Event handler called when the popup opens or closes. */
  onOpenChange?:
    | ((open: boolean, details: WeekPickerRootOpenChangeEventDetails) => void)
    | undefined
  /** Event handler called after any animations complete when the popup opens or closes. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /** A ref to imperative actions: `unmount` and `close`. */
  actionsRef?: { current: PopoverRootActions | null } | undefined
  /**
   * Whether the rest of the page is inert while the popup is open. `'trap-focus'` traps focus
   * and leaves the page interactive.
   * @default false
   */
  modal?: boolean | 'trap-focus' | undefined
  /**
   * Whether choosing a week closes the popup.
   * @default true
   */
  closeOnSelect?: boolean | undefined
  /**
   * The month the calendar shows before the popup first opens. The month of the chosen week's
   * first day, else of today.
   */
  defaultVisibleMonth?: MonthString | DateString | undefined
  /** The first day of the week that holds focus in the open calendar. */
  highlightedWeek?: DateString | null | undefined
  /** Event handler called when the focused week changes, `null` when focus leaves the calendar. */
  onHighlightChange?: ((start: DateString | null) => void) | undefined
  /** The texts the picker and its calendar add, each overridable. */
  labels?: Partial<WeekPickerLabels> | undefined
  children?: Snippet | undefined
}

export interface WeekPickerTriggerState extends PopoverTriggerState {}

export interface WeekPickerTriggerProps extends PartProps<
  WeekPickerTriggerState,
  HTMLButtonElement
> {
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  /** The id of the trigger. */
  id?: string | undefined
}

export interface WeekPickerValueState {
  /** Whether no week is chosen and the placeholder shows. */
  placeholder: boolean
}

export interface WeekPickerValueProps extends Pick<
  PartProps<WeekPickerValueState, HTMLSpanElement>,
  'render' | 'class' | 'style' | 'ref'
> {
  /** The text shown when no week is chosen. */
  placeholder?: string | undefined
  /** The content: a snippet of the chosen week (`null` when none). */
  children?: Snippet<[week: Week | null]> | undefined
  [attribute: string]: unknown
}

export interface WeekPickerPopupState extends PopoverPopupState {}

export interface WeekPickerPopupProps extends PopoverPopupProps {}

export interface WeekPickerPositionerState extends PopoverPositionerState {}

export interface WeekPickerPositionerProps extends PopoverPositionerProps {}

export type WeekPickerCalendarState = WeekCalendarRootState

export interface WeekPickerCalendarProps extends PartProps<WeekCalendarRootState, HTMLDivElement> {
  id?: string | undefined
}

export interface WeekPickerCloseProps extends PopoverCloseProps {}
