import type { JSX } from '@solidjs/web'
import type {
  ChangeEventDetails as CoreChangeEventDetails,
  DateString,
  MonthString,
  WeekPickerLabels,
} from '@hamur/ui-core'
import { createWeekPickerRoot } from '../internals/week-picker'
import type { PopoverRootActions } from '../popover/PopoverRoot'
import type { PopoverChangeEventDetails } from '../popover/context'
import type {
  WeekCalendarRootChangeEventDetails,
  WeekCalendarRootSharedProps,
} from '../week-calendar/WeekCalendarRoot'

export type WeekPickerRootChangeEventReason = 'pointer' | 'keyboard'

export type WeekPickerRootChangeEventDetails = WeekCalendarRootChangeEventDetails

export type WeekPickerVisibleMonthChangeEventDetails = CoreChangeEventDetails<
  'pointer' | 'keyboard' | 'none'
>

/**
 * Groups all parts of a button that shows the chosen week and opens a week calendar in a popup.
 * It renders no element of its own, only the hidden input. The value is the week's first day as
 * an ISO 8601 string such as `'2026-11-08'`.
 *
 * Documentation: [Base UI Week Picker](https://base-ui.com/react/components/week-picker)
 */
export function WeekPickerRoot(props: WeekPickerRootProps) {
  return createWeekPickerRoot()(props as Record<string, unknown>)
}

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
    | ((value: DateString | null, eventDetails: WeekPickerRootChangeEventDetails) => void)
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
    | ((open: boolean, eventDetails: WeekPickerRootOpenChangeEventDetails) => void)
    | undefined
  /** Event handler called after any animations complete when the popup opens or closes. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /** A ref to imperative actions: `unmount` and `close`. */
  actionsRef?: { current: PopoverRootActions | null } | undefined
  /**
   * Whether the rest of the page is inert while the popup is open. `'trap-focus'` traps focus and
   * leaves the page interactive.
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
  children?: JSX.Element
}

export namespace WeekPickerRoot {
  export type Props = WeekPickerRootProps
  export type ChangeEventReason = WeekPickerRootChangeEventReason
  export type ChangeEventDetails = WeekPickerRootChangeEventDetails
  export type OpenChangeEventReason = WeekPickerRootOpenChangeEventReason
  export type OpenChangeEventDetails = WeekPickerRootOpenChangeEventDetails
  export type VisibleMonthChangeEventDetails = WeekPickerVisibleMonthChangeEventDetails
}
