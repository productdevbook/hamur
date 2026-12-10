import type { ChangeEventDetails, FieldRootState } from '@hamur/ui-core'

export type AngleSliderRootChangeEventReason =
  | 'input-change'
  | 'track-press'
  | 'drag'
  | 'keyboard'
  | 'none'

export type AngleSliderRootChangeEventDetails = ChangeEventDetails<AngleSliderRootChangeEventReason>

export type AngleSliderRootCommitEventReason = AngleSliderRootChangeEventReason

export interface AngleSliderRootCommitEventDetails {
  reason: AngleSliderRootCommitEventReason
  event: Event
}

export interface AngleSliderRootState extends FieldRootState {
  /**
   * The value in degrees.
   */
  value: number
  /**
   * Whether the thumb is being dragged.
   */
  dragging: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}
