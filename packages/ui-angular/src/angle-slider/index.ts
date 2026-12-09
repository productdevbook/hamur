import type { ChangeEventDetails } from '@hamur/ui-core'
import {
  AngleSliderControl,
  AngleSliderIndicator,
  AngleSliderLabel,
  AngleSliderMarker,
  AngleSliderRoot,
  AngleSliderThumb,
  AngleSliderValue,
} from './parts'

export {
  AngleSliderControl,
  AngleSliderIndicator,
  AngleSliderLabel,
  AngleSliderMarker,
  AngleSliderRoot,
  AngleSliderThumb,
  AngleSliderValue,
}
export type {
  AngleSliderControlState,
  AngleSliderIndicatorState,
  AngleSliderLabelState,
  AngleSliderMarkerState,
  AngleSliderRootState,
  AngleSliderThumbState,
  AngleSliderValueState,
} from './parts'

export interface AngleSliderCommitEventDetails {
  reason: string
  event: Event
}

export interface AngleSliderValueChangeEvent {
  value: number
  details: ChangeEventDetails
}

export interface AngleSliderValueCommittedEvent {
  value: number
  details: AngleSliderCommitEventDetails
}

/** Every part of the angle slider, for `imports: [AngleSlider]`. */
export const AngleSlider = [
  AngleSliderRoot,
  AngleSliderLabel,
  AngleSliderControl,
  AngleSliderIndicator,
  AngleSliderMarker,
  AngleSliderThumb,
  AngleSliderValue,
] as const
