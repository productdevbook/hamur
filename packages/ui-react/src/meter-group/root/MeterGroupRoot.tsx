'use client'
import type * as React from 'react'
import {
  meterGroupPrimitive,
  meterGroupTags,
  getMeterGroupValueChildren,
} from '@hamur/ui-dom/meter-group'
import { createParts, instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type {
  MeterGroupGetAriaValueText,
  RangeGroupState,
  RangeGroupIndicatorState,
} from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import type { UsePartProps } from '../../internals/primitive'
import { useFormatLocale } from '../../utils/useFormatLocale'

export const meterGroupParts = createParts(meterGroupPrimitive, meterGroupTags)

/**
 * Groups the meters of several values that share one capacity, named by its label.
 * Renders a `<div>` element.
 */
export const MeterGroupRoot = meterGroupParts.Root as React.FC<MeterGroupRoot.Props>

export interface MeterGroupRootState extends RangeGroupState {}

export interface MeterGroupRootProps extends BaseUIComponentProps<'div', MeterGroupRootState> {
  /**
   * Options to format each value and the total.
   */
  format?: Intl.NumberFormatOptions | undefined
  /**
   * A function that returns the `aria-valuetext` of each item, from its formatted value, its entry
   * in `value` and its index.
   */
  getAriaValueText?: MeterGroupGetAriaValueText | undefined
  /**
   * The locale used by `Intl.NumberFormat` when formatting the values.
   * Defaults to the user's runtime locale.
   * When server rendering, `en-US` is used until hydration.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * The capacity every value is measured against.
   * @default 100
   */
  max?: number | undefined
  /**
   * The amounts, in segment order. An entry that is not a finite number, or is negative, counts
   * as `0`.
   */
  value: readonly number[]
}

export namespace MeterGroupRoot {
  export type State = MeterGroupRootState
  export type Props = MeterGroupRootProps
}

/**
 * An accessible label for the group.
 * Renders a `<span>` element.
 */
export const MeterGroupLabel = meterGroupParts.Label as React.FC<MeterGroupLabel.Props>

export interface MeterGroupLabelState extends MeterGroupRootState {}

export interface MeterGroupLabelProps extends BaseUIComponentProps<'span', MeterGroupLabelState> {}

export namespace MeterGroupLabel {
  export type State = MeterGroupLabelState
  export type Props = MeterGroupLabelProps
}

/**
 * Contains the indicators and represents the whole capacity.
 * Renders a `<div>` element.
 */
export const MeterGroupTrack = meterGroupParts.Track as React.FC<MeterGroupTrack.Props>

export interface MeterGroupTrackState extends MeterGroupRootState {}

export interface MeterGroupTrackProps extends BaseUIComponentProps<'div', MeterGroupTrackState> {}

export namespace MeterGroupTrack {
  export type State = MeterGroupTrackState
  export type Props = MeterGroupTrackProps
}

/**
 * Draws the segment of one value along the track.
 * Renders a `<div>` element.
 */
export const MeterGroupIndicator = meterGroupParts.Indicator as React.FC<MeterGroupIndicator.Props>

export interface MeterGroupIndicatorState extends RangeGroupIndicatorState {}

export interface MeterGroupIndicatorProps extends BaseUIComponentProps<
  'div',
  MeterGroupIndicatorState
> {
  /**
   * The position in `value` of the amount this segment draws.
   */
  index: number
}

export namespace MeterGroupIndicator {
  export type State = MeterGroupIndicatorState
  export type Props = MeterGroupIndicatorProps
}

/**
 * A text element displaying the total of the values.
 * Renders a `<span>` element.
 */
export function MeterGroupValue(componentProps: MeterGroupValue.Props) {
  const instance = useRootInstance(instanceContext(meterGroupPrimitive), 'MeterGroup')
  // Resolved here rather than in Root, since this part can hydrate later, e.g. inside Suspense.
  const locale = useFormatLocale((instance.options as { locale?: Intl.LocalesArgument }).locale)
  const children = getMeterGroupValueChildren(instance.options, locale, componentProps.children)
  return usePart(instance, 'value', { ...componentProps, children } as UsePartProps, 'span')
}

export interface MeterGroupValueState extends MeterGroupRootState {}

export interface MeterGroupValueProps extends Omit<
  BaseUIComponentProps<'span', MeterGroupValueState>,
  'children'
> {
  children?: null | ((formattedValue: string, value: number) => React.ReactNode) | undefined
}

export namespace MeterGroupValue {
  export type State = MeterGroupValueState
  export type Props = MeterGroupValueProps
}
