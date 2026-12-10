export * as Progress from './index.parts'
export type { ProgressRootProps, ProgressRootState, ProgressStatus } from './ProgressRoot'
export type { ProgressTrackProps, ProgressTrackState } from './ProgressRoot'
export type { ProgressIndicatorProps, ProgressIndicatorState } from './ProgressRoot'
export type { ProgressValueProps, ProgressValueState } from './ProgressValue'
export type { ProgressLabelProps, ProgressLabelState } from './ProgressRoot'

/** The data attributes of every Progress part. */
export const ProgressRootDataAttributes = {
  /** Present when the progress has completed. */
  complete: 'data-complete',
  /** Present when the progress is in indeterminate state. */
  indeterminate: 'data-indeterminate',
  /** Present while the progress is progressing. */
  progressing: 'data-progressing',
} as const
export const ProgressTrackDataAttributes = ProgressRootDataAttributes
export const ProgressIndicatorDataAttributes = ProgressRootDataAttributes
export const ProgressValueDataAttributes = ProgressRootDataAttributes
export const ProgressLabelDataAttributes = ProgressRootDataAttributes
