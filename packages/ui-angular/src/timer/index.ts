import type {
  TimerCompleteEventDetails,
  TimerLabels,
  TimerRootActions,
  TimerStatus,
  TimerTime,
  TimerValue as CoreTimerValue,
  TimerValueChangeEventDetails,
  TimerValueChangeReason,
} from '@hamur/ui-core'
import {
  Timer,
  TimerLabel,
  TimerRoot,
  TimerSegment,
  TimerSegmentLabel,
  TimerSeparator,
  TimerTrigger,
  TimerValue,
} from './parts'

export {
  Timer,
  TimerLabel,
  TimerRoot,
  TimerSegment,
  TimerSegmentLabel,
  TimerSeparator,
  TimerTrigger,
  TimerValue,
}
export type {
  TimerLabelState,
  TimerRootState,
  TimerSegmentLabelState,
  TimerSegmentState,
  TimerSeparatorState,
  TimerTriggerState,
  TimerValueState,
} from './parts'
export type { TimerLabels, TimerRootActions, TimerStatus, TimerTime }

export type TimerRootValueChangeEventReason = TimerValueChangeReason
export type TimerRootValueChangeEventDetails = TimerValueChangeEventDetails
export type TimerRootCompleteEventDetails = TimerCompleteEventDetails

/** `valueChange`: an action or the completion changed the run; never per tick. */
export interface TimerValueChangeEvent {
  value: CoreTimerValue
  details: TimerRootValueChangeEventDetails
}
