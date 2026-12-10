import type {
  ChangeEventDetails,
  DateString,
  SchedulerActions,
  SchedulerDateChangeReason,
  SchedulerEventActionReason,
  SchedulerEventChange,
  SchedulerEventChangeReason,
  SchedulerEvent as SchedulerEventData,
  SchedulerHandleState,
  SchedulerLabels,
  SchedulerRange,
  SchedulerRootState as CoreSchedulerRootState,
  SchedulerSegment,
  SchedulerValueChangeReason,
  SchedulerView,
  SchedulerViewChangeReason,
} from '@hamur/ui-core'

export type {
  SchedulerActions as SchedulerRootActions,
  SchedulerEventData,
  SchedulerHandleState,
  SchedulerLabels,
  SchedulerSegment,
  SchedulerView,
}

export type SchedulerRootDateChangeEventReason = SchedulerDateChangeReason
export type SchedulerRootDateChangeEventDetails = ChangeEventDetails<SchedulerDateChangeReason>
export type SchedulerRootViewChangeEventReason = SchedulerViewChangeReason
export type SchedulerRootViewChangeEventDetails = ChangeEventDetails<SchedulerViewChangeReason>
export type SchedulerRootValueChangeEventReason = SchedulerValueChangeReason
export type SchedulerRootValueChangeEventDetails = ChangeEventDetails<SchedulerValueChangeReason>
export type SchedulerRootEventChangeEventReason = SchedulerEventChangeReason
export type SchedulerRootEventChangeEventDetails = ChangeEventDetails<SchedulerEventChangeReason>
export type SchedulerRootChangeEventDetails =
  | SchedulerRootDateChangeEventDetails
  | SchedulerRootViewChangeEventDetails
  | SchedulerRootValueChangeEventDetails
  | SchedulerRootEventChangeEventDetails

/** `viewChange`: `actionsRef.setView` changes the view. */
export interface SchedulerViewChangeEvent {
  value: SchedulerView
  details: SchedulerRootViewChangeEventDetails
}

/** `dateChange`: the range moves (the buttons, Page Up and Page Down, `actionsRef`). */
export interface SchedulerDateChangeEvent {
  value: DateString
  details: SchedulerRootDateChangeEventDetails
}

/** `valueChange`: a selection is committed or cleared. */
export interface SchedulerValueChangeEvent {
  value: SchedulerRange | null
  details: SchedulerRootValueChangeEventDetails
}

/** `eventChange`: once per gesture, at the drop, with the event's new and previous range. */
export interface SchedulerEventChangeEvent {
  value: SchedulerEventChange
  details: SchedulerRootEventChangeEventDetails
}

export type SchedulerEventActionDetails = ChangeEventDetails<SchedulerEventActionReason>

export interface SchedulerNavigationButtonState extends CoreSchedulerRootState {}
