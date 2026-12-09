import { getProgressValueChildren, progressPrimitive, progressTags } from '@hamur/ui-core/progress'
import type { ProgressOptions } from '@hamur/ui-core/progress'
import { getRangeLocale } from '@hamur/ui-core'
import type { ProgressState, ProgressStatus } from '@hamur/ui-core'
import { createBareParts } from '../primitive'
import { rangeRoot, rangeValue } from '../range'

export type { ProgressStatus }
export type ProgressRootState = ProgressState
export type ProgressValueState = ProgressRootState
export type ProgressLabelState = ProgressRootState
export type ProgressTrackState = ProgressRootState
export type ProgressIndicatorState = ProgressRootState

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

const parts = createBareParts(progressPrimitive, progressTags, rangeRoot)

/**
 * Groups all parts of the progress bar and provides the task completion status to screen readers.
 * Renders a `<div>` element.
 */
export const ProgressRoot = parts.Root

/** Contains the progress bar indicator. Renders a `<div>` element. */
export const ProgressTrack = parts.Track

/** Visualizes the completion status of the task. Renders a `<div>` element. */
export const ProgressIndicator = parts.Indicator

/** An accessible label for the progress bar. Renders a `<span>` element. */
export const ProgressLabel = parts.Label

/**
 * A text element displaying the current value. Renders a `<span>` element. The default slot is
 * called with `(formattedValue, value)`, as upstream's function child.
 */
export const ProgressValue = rangeValue(progressPrimitive, progressTags.value, (instance, slot) => {
  const options = instance.options as ProgressOptions
  return getProgressValueChildren(
    options,
    getRangeLocale(options.locale, instance.state.hydrated),
    slot,
  )
})

export const Progress = {
  Root: ProgressRoot,
  Track: ProgressTrack,
  Indicator: ProgressIndicator,
  Value: ProgressValue,
  Label: ProgressLabel,
}
