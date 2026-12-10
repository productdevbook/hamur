import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ProgressState, ProgressStatus } from '@hamur/ui-core'
import { progressPrimitive, progressTags } from '@hamur/ui-core/progress'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'
import { withRangePresentation } from '../internals/range'

const parts = createParts(progressPrimitive, progressTags)

/**
 * Groups all parts of the progress bar and provides the task completion status to screen readers.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Progress](https://base-ui.com/react/components/progress)
 */
export function ProgressRoot(props: ProgressRootProps): JSX.Element {
  return createComponent(parts.Root, withRangePresentation(props) as never)
}

export type { ProgressStatus }

export interface ProgressRootState extends ProgressState {}

export interface ProgressRootProps
  extends
    PartProps<ProgressRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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
export function ProgressTrack(props: ProgressTrackProps): JSX.Element {
  return createComponent(parts.Track, props as never)
}

export interface ProgressTrackState extends ProgressRootState {}

export interface ProgressTrackProps
  extends
    PartProps<ProgressTrackState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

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
export function ProgressIndicator(props: ProgressIndicatorProps): JSX.Element {
  return createComponent(parts.Indicator, props as never)
}

export interface ProgressIndicatorState extends ProgressRootState {}

export interface ProgressIndicatorProps
  extends
    PartProps<ProgressIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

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
export function ProgressLabel(props: ProgressLabelProps): JSX.Element {
  return createComponent(parts.Label, props as never)
}

export interface ProgressLabelState extends ProgressRootState {}

export interface ProgressLabelProps
  extends
    PartProps<ProgressLabelState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
}

export namespace ProgressLabel {
  export type State = ProgressLabelState
  export type Props = ProgressLabelProps
}
