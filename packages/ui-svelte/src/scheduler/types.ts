import type { Snippet } from 'svelte'
import type {
  ChangeEventDetails,
  DateString,
  DateTimeString,
  SchedulerActions,
  SchedulerAgendaData,
  SchedulerDateChangeReason,
  SchedulerEvent,
  SchedulerEventActionReason,
  SchedulerEventChange,
  SchedulerEventChangeReason,
  SchedulerEventState,
  SchedulerGridData,
  SchedulerHandleState,
  SchedulerLabels,
  SchedulerRange,
  SchedulerRootState as CoreSchedulerRootState,
  SchedulerSegment,
  SchedulerSlotState,
  SchedulerValueChangeReason,
  SchedulerView,
  SchedulerViewChangeReason,
  TimeString,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element.svelte'

export interface SchedulerRootState extends CoreSchedulerRootState {}

export type SchedulerRootDateChangeEventReason = SchedulerDateChangeReason
export type SchedulerRootDateChangeEventDetails =
  ChangeEventDetails<SchedulerRootDateChangeEventReason>
export type SchedulerRootViewChangeEventReason = SchedulerViewChangeReason
export type SchedulerRootViewChangeEventDetails =
  ChangeEventDetails<SchedulerRootViewChangeEventReason>
export type SchedulerRootValueChangeEventReason = SchedulerValueChangeReason
export type SchedulerRootValueChangeEventDetails =
  ChangeEventDetails<SchedulerRootValueChangeEventReason>
export type SchedulerRootEventChangeEventReason = SchedulerEventChangeReason
export type SchedulerRootEventChangeEventDetails =
  ChangeEventDetails<SchedulerRootEventChangeEventReason>
export type SchedulerRootChangeEventDetails =
  | SchedulerRootDateChangeEventDetails
  | SchedulerRootViewChangeEventDetails
  | SchedulerRootValueChangeEventDetails
  | SchedulerRootEventChangeEventDetails
export type SchedulerRootActions = SchedulerActions
export type SchedulerRootLabels = SchedulerLabels

export interface SchedulerRootProps extends PartProps<SchedulerRootState, HTMLDivElement> {
  /** The view. To render an uncontrolled scheduler, use `defaultView` instead. */
  view?: SchedulerView | undefined
  /**
   * The view when the component is initially rendered.
   * @default 'week'
   */
  defaultView?: SchedulerView | undefined
  /** Event handler called when `actionsRef.setView` changes the view. */
  onViewChange?:
    | ((view: SchedulerView, eventDetails: SchedulerRootViewChangeEventDetails) => void)
    | undefined
  /**
   * The anchor of the range shown (`YYYY-MM-DD`). To render an uncontrolled scheduler, use
   * `defaultDate` instead.
   */
  date?: DateString | undefined
  /** The anchor of the range when the component is initially rendered. Today when missing. */
  defaultDate?: DateString | undefined
  /**
   * Event handler called when the range moves: the buttons, Page Up and Page Down,
   * `actionsRef`.
   */
  onDateChange?:
    | ((date: DateString, eventDetails: SchedulerRootDateChangeEventDetails) => void)
    | undefined
  /**
   * The events, never written: a move or a resize is a request through `onEventChange`.
   * @default []
   */
  events?: readonly SchedulerEvent[] | undefined
  /**
   * Event handler called once per gesture, at the drop, with the event's new and previous
   * range.
   */
  onEventChange?:
    | ((change: SchedulerEventChange, eventDetails: SchedulerRootEventChangeEventDetails) => void)
    | undefined
  /**
   * The selected range of a new event. To render an uncontrolled scheduler, use
   * `defaultValue`.
   */
  value?: SchedulerRange | null | undefined
  /**
   * The selected range when the component is initially rendered.
   * @default null
   */
  defaultValue?: SchedulerRange | null | undefined
  /** Event handler called when a selection is committed. */
  onValueChange?:
    | ((value: SchedulerRange | null, eventDetails: SchedulerRootValueChangeEventDetails) => void)
    | undefined
  /**
   * The minutes of a slot (a row of the time grid).
   * @default 30
   */
  slotDuration?: number | undefined
  /**
   * The minutes of a drag step and of an arrow key while grabbed.
   * @default 15
   */
  snapDuration?: number | undefined
  /**
   * The minutes of Shift and an arrow key while grabbed.
   * @default 60
   */
  largeStep?: number | undefined
  /**
   * The minutes a click or Enter on a slot selects.
   * @default 60
   */
  defaultEventDuration?: number | undefined
  /**
   * The start of each day's visible window.
   * @default '00:00'
   */
  minTime?: TimeString | undefined
  /**
   * The end of each day's visible window; `'24:00'` is the end of the day.
   * @default '24:00'
   */
  maxTime?: TimeString | undefined
  /** The time the Grid scrolls to on mount. The current hour when missing. */
  scrollToTime?: TimeString | undefined
  /**
   * The days the `agenda` view lists from `date`.
   * @default 7
   */
  agendaDays?: number | undefined
  /**
   * Whether the `month` view always shows six weeks.
   * @default false
   */
  fixedWeeks?: boolean | undefined
  /**
   * The locale of the texts and of the week.
   * @default 'en-US'
   */
  locale?: string | undefined
  /** The first day of the week, 0 is Sunday. The locale's when missing. */
  firstDayOfWeek?: number | null | undefined
  /** Whether a slot cannot be selected or dropped on; gets its start and exclusive end. */
  isSlotUnavailable?: ((start: string, end: string) => boolean) | undefined
  /**
   * Whether nothing can be selected, moved or resized; navigation and `onAction` work.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the scheduler ignores every interaction but moving focus.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The milliseconds a touch or pen holds an Event or a Slot before a gesture starts.
   * @default 250
   */
  longPressDelay?: number | undefined
  /** Today (`YYYY-MM-DD`). Read after mount in `timeZone` when missing. */
  today?: DateString | undefined
  /** Now (`YYYY-MM-DDTHH:MM`). Read after mount in `timeZone`, and each minute, when missing. */
  now?: DateTimeString | undefined
  /**
   * The IANA time zone that decides today and now when they are read. The runtime's when
   * missing.
   */
  timeZone?: string | undefined
  /** The texts of the parts and the status messages, in English by default. */
  labels?: Partial<SchedulerLabels> | undefined
  /** A ref to imperative actions. */
  actionsRef?: { current: SchedulerActions | null } | undefined
}

export interface SchedulerHeadingState extends SchedulerRootState {}

export interface SchedulerHeadingProps extends PartProps<
  SchedulerHeadingState,
  HTMLHeadingElement
> {}

export interface SchedulerNavigationButtonState extends SchedulerRootState {}

export interface SchedulerNavigationButtonProps extends PartProps<
  SchedulerNavigationButtonState,
  HTMLButtonElement
> {
  /**
   * Whether the button stays focusable while the Root is disabled.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface SchedulerPrevButtonState extends SchedulerNavigationButtonState {}

export interface SchedulerPrevButtonProps extends SchedulerNavigationButtonProps {}

export interface SchedulerNextButtonState extends SchedulerNavigationButtonState {}

export interface SchedulerNextButtonProps extends SchedulerNavigationButtonProps {}

export interface SchedulerTodayButtonState extends SchedulerNavigationButtonState {}

export interface SchedulerTodayButtonProps extends SchedulerNavigationButtonProps {}

export type { SchedulerGridData }

export interface SchedulerGridState extends SchedulerRootState {}

export interface SchedulerGridProps extends Pick<
  PartProps<SchedulerGridState, HTMLDivElement>,
  'render' | 'class' | 'style' | 'ref'
> {
  /** The rows of the grid: a snippet of the grid's model (`SchedulerGridData`). */
  children?: Snippet<[grid: SchedulerGridData]> | undefined
  [attribute: string]: unknown
}

export interface SchedulerGridHeaderState extends SchedulerRootState {}

export interface SchedulerGridHeaderProps extends PartProps<
  SchedulerGridHeaderState,
  HTMLDivElement
> {}

export interface SchedulerGridBodyState extends SchedulerRootState {}

export interface SchedulerGridBodyProps extends PartProps<SchedulerGridBodyState, HTMLDivElement> {}

export interface SchedulerGridRowState extends SchedulerRootState {}

export interface SchedulerGridRowProps extends PartProps<SchedulerGridRowState, HTMLDivElement> {}

export interface SchedulerHeaderCellState {
  today: boolean
  weekend: boolean
  outsideMonth: boolean
}

export interface SchedulerHeaderCellProps extends PartProps<
  SchedulerHeaderCellState,
  HTMLDivElement
> {
  /** The day of a time grid column, a `DateString`. */
  date?: string | undefined
  /** The weekday of a month grid column, 0 being Sunday. */
  weekday?: number | undefined
}

export interface SchedulerRowHeaderState {
  /** Whether the row is the first of an hour. */
  hour: boolean
  /** Whether it is the all-day row's header. */
  allDay: boolean
}

export interface SchedulerRowHeaderProps extends PartProps<
  SchedulerRowHeaderState,
  HTMLDivElement
> {
  /** The time of the hour's first slot, a `TimeString`; the hour's other rows leave it out. */
  time?: string | undefined
}

export type { SchedulerSlotState }

export interface SchedulerSlotProps extends PartProps<SchedulerSlotState, HTMLDivElement> {
  /** The start of a timed slot, a `DateTimeString`. */
  start?: string | undefined
  /** The day of an all-day cell or a month cell, a `DateString`. */
  date?: string | undefined
}

export type { SchedulerEventState }

export type SchedulerEventActionDetails = ChangeEventDetails<SchedulerEventActionReason>

export interface SchedulerEventProps extends PartProps<SchedulerEventState, HTMLDivElement> {
  /** The event, one of the Root's `events`. */
  event: SchedulerEvent
  /** The segment of the event this part draws, from the Grid's or the Agenda's model. */
  segment?: SchedulerSegment | undefined
  /**
   * Whether the event cannot be activated, moved or resized. It stays focusable.
   * @default false
   */
  disabled?: boolean | undefined
  /** Called when the event is activated by a click, Enter or Space. */
  onAction?: ((details: SchedulerEventActionDetails) => void) | undefined
}

export type { SchedulerHandleState }

export interface SchedulerHandleProps extends PartProps<SchedulerHandleState, HTMLButtonElement> {
  /** The event whose handle this is. */
  event: SchedulerEvent
  /** The segment of the event drawn by the Event this handle follows. */
  segment?: SchedulerSegment | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface SchedulerMoveHandleState extends SchedulerHandleState {}

export interface SchedulerMoveHandleProps extends SchedulerHandleProps {}

export interface SchedulerResizeHandleState extends SchedulerHandleState {}

export interface SchedulerResizeHandleProps extends SchedulerHandleProps {
  /** The edge of the event this handle moves. */
  edge: 'start' | 'end'
}

export interface SchedulerPlaceholderState {
  /** What the preview is of. */
  kind: 'move' | 'resize' | 'select' | undefined
  /** Whether the preview lies over an unavailable slot. */
  invalid: boolean
}

export interface SchedulerPlaceholderProps extends PartProps<
  SchedulerPlaceholderState,
  HTMLDivElement
> {}

export interface SchedulerNowIndicatorState {}

export interface SchedulerNowIndicatorProps extends PartProps<
  SchedulerNowIndicatorState,
  HTMLDivElement
> {}

export interface SchedulerMoreButtonState {
  /** The day's events the app does not draw. */
  count: number
}

export interface SchedulerMoreButtonProps extends PartProps<
  SchedulerMoreButtonState,
  HTMLButtonElement
> {
  /** The day, a `DateString`. */
  date: string
  /** The number of the day's events the app does not draw. */
  count: number
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export type { SchedulerAgendaData }

export interface SchedulerAgendaState extends SchedulerRootState {}

export interface SchedulerAgendaProps extends Pick<
  PartProps<SchedulerAgendaState, HTMLDivElement>,
  'render' | 'class' | 'style' | 'ref'
> {
  /** The days of the agenda: a snippet of its model (`SchedulerAgendaData`). */
  children?: Snippet<[agenda: SchedulerAgendaData]> | undefined
  [attribute: string]: unknown
}

export interface SchedulerAgendaDayState {
  today: boolean
  /** Whether the day has no events. */
  empty: boolean
}

export interface SchedulerAgendaDayProps extends PartProps<
  SchedulerAgendaDayState,
  HTMLDivElement
> {
  /** The day, a `DateString`. */
  date: string
}

export interface SchedulerAgendaHeadingState {}

export interface SchedulerAgendaHeadingProps extends PartProps<
  SchedulerAgendaHeadingState,
  HTMLHeadingElement
> {}

export interface SchedulerEmptyState {
  view: string
}

export interface SchedulerEmptyProps extends PartProps<SchedulerEmptyState, HTMLDivElement> {}
