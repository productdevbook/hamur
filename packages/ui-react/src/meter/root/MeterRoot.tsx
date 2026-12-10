'use client'
import type * as React from 'react'
import { meterPrimitive, meterTags } from '@hamur/ui-core/meter'
import { createParts } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { withRangePresentation } from '../../utils/rangePresentation'

const meterParts = createParts(meterPrimitive, meterTags)
const Root = meterParts.Root as React.FC<MeterRoot.Props>

/**
 * Groups all parts of the meter and provides the value for screen readers.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Meter](https://base-ui.com/react/components/meter)
 */
export function MeterRoot(componentProps: MeterRoot.Props) {
  return <Root {...componentProps}>{withRangePresentation(componentProps.children)}</Root>
}

export interface MeterRootState {}

export interface MeterRootProps extends BaseUIComponentProps<'div', MeterRootState> {
  /**
   * A string value that provides a user-friendly name for `aria-valuenow`, the current value of the meter.
   */
  'aria-valuetext'?: React.AriaAttributes['aria-valuetext'] | undefined
  /**
   * Options to format the value.
   */
  format?: Intl.NumberFormatOptions | undefined
  /**
   * A function that returns a string value that provides a human-readable text alternative for `aria-valuenow`, the current value of the meter.
   */
  getAriaValueText?: ((formattedValue: string, value: number) => string) | undefined
  /**
   * The locale used by `Intl.NumberFormat` when formatting the value.
   * Defaults to the user's runtime locale.
   * When server rendering, `en-US` is used until hydration.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * The maximum value
   * @default 100
   */
  max?: number | undefined
  /**
   * The minimum value
   * @default 0
   */
  min?: number | undefined
  /**
   * The current value.
   */
  value: number
}

export namespace MeterRoot {
  export type State = MeterRootState
  export type Props = MeterRootProps
}

/**
 * Contains the meter indicator and represents the entire range of the meter.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Meter](https://base-ui.com/react/components/meter)
 */
export const MeterTrack = meterParts.Track as unknown as (
  props: MeterTrack.Props,
) => React.JSX.Element

export interface MeterTrackState extends MeterRootState {}

export interface MeterTrackProps extends BaseUIComponentProps<'div', MeterTrackState> {}

export namespace MeterTrack {
  export type State = MeterTrackState
  export type Props = MeterTrackProps
}

/**
 * Visualizes the position of the value along the range.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Meter](https://base-ui.com/react/components/meter)
 */
export const MeterIndicator = meterParts.Indicator as unknown as (
  props: MeterIndicator.Props,
) => React.JSX.Element

export interface MeterIndicatorState extends MeterRootState {}

export interface MeterIndicatorProps extends BaseUIComponentProps<'div', MeterIndicatorState> {}

export namespace MeterIndicator {
  export type State = MeterIndicatorState
  export type Props = MeterIndicatorProps
}

/**
 * An accessible label for the meter.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Meter](https://base-ui.com/react/components/meter)
 */
export const MeterLabel = meterParts.Label as unknown as (
  props: MeterLabel.Props,
) => React.JSX.Element

export interface MeterLabelState extends MeterRootState {}

export interface MeterLabelProps extends BaseUIComponentProps<'span', MeterLabelState> {}

export namespace MeterLabel {
  export type State = MeterLabelState
  export type Props = MeterLabelProps
}
