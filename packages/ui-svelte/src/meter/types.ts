import type { Snippet } from 'svelte'
import type { PartProps } from '../internals/primitive.svelte'

export interface MeterRootState {}

export interface MeterRootProps extends PartProps<MeterRootState> {
  /**
   * A string value that provides a user-friendly name for `aria-valuenow`, the current value of the meter.
   */
  'aria-valuetext'?: string | undefined
  /**
   * Options to format the value.
   */
  format?: Intl.NumberFormatOptions | undefined
  /**
   * A function that returns a string value that provides a human-readable text alternative for the current value of the meter.
   */
  getAriaValueText?: ((formattedValue: string, value: number) => string) | undefined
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
   * The current value.
   */
  value: number
}

export interface MeterTrackState extends MeterRootState {}

export interface MeterTrackProps extends PartProps<MeterTrackState> {}

export interface MeterIndicatorState extends MeterRootState {}

export interface MeterIndicatorProps extends PartProps<MeterIndicatorState> {}

export interface MeterValueState extends MeterRootState {}

export interface MeterValueProps extends Pick<
  PartProps<MeterValueState>,
  'render' | 'class' | 'style' | 'ref'
> {
  [attribute: string]: unknown
  /**
   * A snippet that renders the value. It receives the formatted value and the raw value.
   * Without it, the formatted value is rendered.
   */
  children?: Snippet<[formattedValue: string, value: number]> | null | undefined
}

export interface MeterLabelState extends MeterRootState {}

export interface MeterLabelProps extends PartProps<MeterLabelState> {}
