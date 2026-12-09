'use client'
import type * as React from 'react'
import type { ProgressState, ProgressStatus } from '@hamur/ui-core'
import { progressPrimitive, progressTags } from '@hamur/ui-core/progress'
import { createParts } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { withRangePresentation } from '../../utils/rangePresentation'

const progressParts = createParts(progressPrimitive, progressTags)
const Root = progressParts.Root as React.FC<ProgressRoot.Props>

/**
 * Groups all parts of the progress bar and provides the task completion status to screen readers.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Progress](https://base-ui.com/react/components/progress)
 */
export function ProgressRoot(componentProps: ProgressRoot.Props) {
  return <Root {...componentProps}>{withRangePresentation(componentProps.children)}</Root>
}

export type { ProgressStatus }

export interface ProgressRootState extends ProgressState {}

export interface ProgressRootProps extends BaseUIComponentProps<'div', ProgressRootState> {
  /**
   * A string value that provides a user-friendly name for `aria-valuenow`, the current value of the progress bar.
   */
  'aria-valuetext'?: React.AriaAttributes['aria-valuetext'] | undefined
  /**
   * Options to format the value.
   */
  format?: Intl.NumberFormatOptions | undefined
  /**
   * Accepts a function which returns a string value that provides a human-readable text alternative for the current value of the progress bar.
   */
  getAriaValueText?: ((formattedValue: string, value: number | null) => string) | undefined
  /**
   * The locale used by `Intl.NumberFormat` when formatting the value.
   * Defaults to the user's runtime locale.
   * When server rendering, `en-US` is used until hydration.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * The maximum value.
   * @default 100
   */
  max?: number | undefined
  /**
   * The minimum value.
   * @default 0
   */
  min?: number | undefined
  /**
   * The current value. The component is indeterminate when value is `null`.
   */
  value: number | null
}

export namespace ProgressRoot {
  export type State = ProgressRootState
  export type Props = ProgressRootProps
}

/**
 * Contains the progress bar indicator.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Progress](https://base-ui.com/react/components/progress)
 */
export const ProgressTrack = progressParts.Track as unknown as (
  props: ProgressTrack.Props,
) => React.JSX.Element

export interface ProgressTrackState extends ProgressRootState {}

export interface ProgressTrackProps extends BaseUIComponentProps<'div', ProgressTrackState> {}

export namespace ProgressTrack {
  export type State = ProgressTrackState
  export type Props = ProgressTrackProps
}

/**
 * Visualizes the completion status of the task.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Progress](https://base-ui.com/react/components/progress)
 */
export const ProgressIndicator = progressParts.Indicator as unknown as (
  props: ProgressIndicator.Props,
) => React.JSX.Element

export interface ProgressIndicatorState extends ProgressRootState {}

export interface ProgressIndicatorProps extends BaseUIComponentProps<
  'div',
  ProgressIndicatorState
> {}

export namespace ProgressIndicator {
  export type State = ProgressIndicatorState
  export type Props = ProgressIndicatorProps
}

/**
 * An accessible label for the progress bar.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Progress](https://base-ui.com/react/components/progress)
 */
export const ProgressLabel = progressParts.Label as unknown as (
  props: ProgressLabel.Props,
) => React.JSX.Element

export interface ProgressLabelState extends ProgressRootState {}

export interface ProgressLabelProps extends BaseUIComponentProps<'span', ProgressLabelState> {}

export namespace ProgressLabel {
  export type State = ProgressLabelState
  export type Props = ProgressLabelProps
}
