'use client'
import type * as React from 'react'
import {
  getProgressGroupValueChildren,
  progressGroupPrimitive,
  progressGroupTags,
} from '@hamur/ui-dom/progress-group'
import type {
  ProgressGroupGetAriaValueText,
  ProgressState,
  RangeGroupIndicatorState,
  RangeGroupState,
} from '@hamur/ui-core'
import { createParts, instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useFormatLocale } from '../../utils/useFormatLocale'

export const progressGroupParts = createParts(progressGroupPrimitive, progressGroupTags)

/**
 * Groups the progress bars of the parts of one task, named by its label.
 * Renders a `<div>` element.
 */
export const ProgressGroupRoot = progressGroupParts.Root as React.FC<ProgressGroupRoot.Props>

export interface ProgressGroupRootState extends ProgressState, RangeGroupState {}

export interface ProgressGroupRootProps extends BaseUIComponentProps<
  'div',
  ProgressGroupRootState
> {
  /**
   * Options to format each value and the total.
   */
  format?: Intl.NumberFormatOptions | undefined
  /**
   * A function that returns the `aria-valuetext` of each item, from its formatted value, its entry
   * in `value` (`null` while indeterminate) and its index.
   */
  getAriaValueText?: ProgressGroupGetAriaValueText | undefined
  /**
   * The locale used by `Intl.NumberFormat` when formatting the values.
   * Defaults to the user's runtime locale.
   * When server rendering, `en-US` is used until hydration.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * The amount the task completes at.
   * @default 100
   */
  max?: number | undefined
  /**
   * The amounts, in segment order. The group is indeterminate when value is `null`. An entry that
   * is not a finite number, or is negative, counts as `0`.
   */
  value: readonly number[] | null
}

export namespace ProgressGroupRoot {
  export type State = ProgressGroupRootState
  export type Props = ProgressGroupRootProps
}

/**
 * An accessible label for the group.
 * Renders a `<span>` element.
 */
export const ProgressGroupLabel = progressGroupParts.Label as React.FC<ProgressGroupLabel.Props>

export interface ProgressGroupLabelState extends ProgressGroupRootState {}

export interface ProgressGroupLabelProps extends BaseUIComponentProps<
  'span',
  ProgressGroupLabelState
> {}

export namespace ProgressGroupLabel {
  export type State = ProgressGroupLabelState
  export type Props = ProgressGroupLabelProps
}

/**
 * Contains the indicators and represents the whole capacity.
 * Renders a `<div>` element.
 */
export const ProgressGroupTrack = progressGroupParts.Track as React.FC<ProgressGroupTrack.Props>

export interface ProgressGroupTrackState extends ProgressGroupRootState {}

export interface ProgressGroupTrackProps extends BaseUIComponentProps<
  'div',
  ProgressGroupTrackState
> {}

export namespace ProgressGroupTrack {
  export type State = ProgressGroupTrackState
  export type Props = ProgressGroupTrackProps
}

/**
 * Draws the segment of one value along the track; no size while indeterminate.
 * Renders a `<div>` element.
 */
export const ProgressGroupIndicator =
  progressGroupParts.Indicator as React.FC<ProgressGroupIndicator.Props>

export interface ProgressGroupIndicatorState
  extends ProgressGroupRootState, RangeGroupIndicatorState {}

export interface ProgressGroupIndicatorProps extends BaseUIComponentProps<
  'div',
  ProgressGroupIndicatorState
> {
  /**
   * The position in `value` of the amount this segment draws.
   */
  index: number
}

export namespace ProgressGroupIndicator {
  export type State = ProgressGroupIndicatorState
  export type Props = ProgressGroupIndicatorProps
}

/**
 * A text element displaying the total of the values.
 * Renders a `<span>` element.
 */
export function ProgressGroupValue(componentProps: ProgressGroupValue.Props) {
  const instance = useRootInstance(instanceContext(progressGroupPrimitive), 'ProgressGroup')
  // Resolved here rather than in Root, since this part can hydrate later, e.g. inside Suspense.
  const locale = useFormatLocale((instance.options as { locale?: Intl.LocalesArgument }).locale)
  const children = getProgressGroupValueChildren(instance.options, locale, componentProps.children)
  return usePart(instance, 'value', { ...componentProps, children } as UsePartProps, 'span')
}

export interface ProgressGroupValueState extends ProgressGroupRootState {}

export interface ProgressGroupValueProps extends Omit<
  BaseUIComponentProps<'span', ProgressGroupValueState>,
  'children'
> {
  children?:
    | null
    | ((formattedValue: string | null, value: number | null) => React.ReactNode)
    | undefined
}

export namespace ProgressGroupValue {
  export type State = ProgressGroupValueState
  export type Props = ProgressGroupValueProps
}
