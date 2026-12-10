import type { Snippet } from 'svelte'
import type { ProgressState, ProgressStatus } from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type { ProgressStatus }
export interface ProgressRootState extends ProgressState {}

export interface ProgressRootProps extends PartProps<ProgressRootState> {
  /**
   * A string value that provides a user-friendly name for `aria-valuenow`, the current value of the progress bar.
   */
  'aria-valuetext'?: string | undefined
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

export interface ProgressTrackState extends ProgressRootState {}

export interface ProgressTrackProps extends PartProps<ProgressTrackState> {}

export interface ProgressIndicatorState extends ProgressRootState {}

export interface ProgressIndicatorProps extends PartProps<ProgressIndicatorState> {}

export interface ProgressValueState extends ProgressRootState {}

export interface ProgressValueProps extends Pick<
  PartProps<ProgressValueState>,
  'render' | 'class' | 'style' | 'ref'
> {
  [attribute: string]: unknown
  /**
   * A snippet that renders the value. It receives the formatted value (`'indeterminate'` while
   * indeterminate) and the raw value. Without it, the formatted value is rendered.
   */
  children?: Snippet<[formattedValue: string | null, value: number | null]> | null | undefined
}

export interface ProgressLabelState extends ProgressRootState {}

export interface ProgressLabelProps extends PartProps<ProgressLabelState> {}
