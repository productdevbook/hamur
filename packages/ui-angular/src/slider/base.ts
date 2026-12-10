import type { ChangeEventDetails } from '@hamur/ui-core'
import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderLabel,
  SliderRoot,
  SliderThumb,
  SliderTrack,
  SliderValue,
} from './parts'

export {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderLabel,
  SliderRoot,
  SliderThumb,
  SliderTrack,
  SliderValue,
}
export type {
  SliderControlState,
  SliderIndicatorState,
  SliderLabelState,
  SliderRootState,
  SliderThumbState,
  SliderTrackState,
  SliderValueState,
} from './parts'
export type { SliderThumbMetadata } from './sliderParts'
export { provideDefaultInputs } from '../internals/defaultInputs'

export type SliderOrientation = 'horizontal' | 'vertical'

export interface SliderChangeEventDetails extends ChangeEventDetails {
  /** The index of the active thumb at the time of the change. */
  activeThumbIndex: number
}

export interface SliderCommitEventDetails {
  reason: string
  event: Event
}

export interface SliderValueChangeEvent {
  value: number | number[]
  details: SliderChangeEventDetails
}

export interface SliderValueCommittedEvent {
  value: number | readonly number[]
  details: SliderCommitEventDetails
}
