import type { ChangeEventDetails } from '@hamur/ui-core'

export type ImageCompareRootChangeEventReason =
  | 'input-change'
  | 'track-press'
  | 'drag'
  | 'keyboard'
  | 'pointer'
  | 'none'

export type ImageCompareRootChangeEventDetails =
  ChangeEventDetails<ImageCompareRootChangeEventReason>

export type ImageCompareRootCommitEventReason = ImageCompareRootChangeEventReason

export interface ImageCompareRootCommitEventDetails {
  reason: ImageCompareRootCommitEventReason
  event: Event
}

export interface ImageCompareRootState {
  /**
   * The share in percent of the Before layer that shows.
   */
  value: number
  /**
   * The axis the divider moves along.
   */
  orientation: 'horizontal' | 'vertical'
  /**
   * Whether the divider is being dragged.
   */
  dragging: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}
