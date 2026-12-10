import type { ChangeEventDetails, FieldRootState } from '@hamur/ui-core'

export type Orientation = 'horizontal' | 'vertical'

export type SliderRootChangeEventReason =
  | 'input-change'
  | 'track-press'
  | 'drag'
  | 'keyboard'
  | 'none'

export interface SliderRootChangeEventCustomProperties {
  activeThumbIndex: number
}

export type SliderRootChangeEventDetails = ChangeEventDetails<SliderRootChangeEventReason> &
  SliderRootChangeEventCustomProperties

export type SliderRootCommitEventReason =
  | 'input-change'
  | 'track-press'
  | 'drag'
  | 'keyboard'
  | 'none'

export interface SliderRootCommitEventDetails {
  reason: SliderRootCommitEventReason
  event: Event
}

export interface SliderRootState extends FieldRootState {
  activeThumbIndex: number
  disabled: boolean
  dragging: boolean
  max: number
  min: number
  minStepsBetweenValues: number
  orientation: Orientation
  step: number
  values: readonly number[]
  /** Whether a `valueCommittedAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueCommittedAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface ThumbMetadata {
  inputId: string | undefined
}
