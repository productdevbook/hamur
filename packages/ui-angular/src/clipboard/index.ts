import type {
  ClipboardLabels,
  ClipboardStatus,
  ClipboardStatusChangeEventDetails,
  ClipboardStatusChangeReason,
} from '@hamur/ui-core'

export {
  Clipboard,
  ClipboardIndicator,
  ClipboardInput,
  ClipboardLabel,
  ClipboardRoot,
  ClipboardTrigger,
  ClipboardValue,
} from './parts'
export type {
  ClipboardIndicatorState,
  ClipboardInputState,
  ClipboardLabelState,
  ClipboardRootState,
  ClipboardTriggerState,
  ClipboardValueState,
} from './parts'
export type { ClipboardLabels, ClipboardStatus }

export type ClipboardRootStatusChangeEventReason = ClipboardStatusChangeReason
export type ClipboardRootStatusChangeEventDetails = ClipboardStatusChangeEventDetails

/** `statusChange`: every status change, `copying` and `idle` included. */
export interface ClipboardStatusChangeEvent {
  value: ClipboardStatus
  details: ClipboardRootStatusChangeEventDetails
}
