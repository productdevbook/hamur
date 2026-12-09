import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  MeterGroupGetAriaValueText,
  RangeGroupIndicatorState,
  RangeGroupState,
} from '@hamur/ui-core'
import { meterGroupPrimitive, meterGroupTags } from '@hamur/ui-dom/meter-group'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

export const meterGroupParts = createParts(meterGroupPrimitive, meterGroupTags)

/**
 * Groups the meters of several values that share one capacity, named by its label.
 * Renders a `<div>` element.
 */
export function MeterGroupRoot(props: MeterGroupRootProps): JSX.Element {
  return createComponent(meterGroupParts.Root, props as never)
}

export interface MeterGroupRootState extends RangeGroupState {}

export interface MeterGroupRootProps
  extends
    PartProps<MeterGroupRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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
export function MeterGroupLabel(props: MeterGroupLabelProps): JSX.Element {
  return createComponent(meterGroupParts.Label, props as never)
}

export interface MeterGroupLabelState extends MeterGroupRootState {}

export interface MeterGroupLabelProps
  extends
    PartProps<MeterGroupLabelState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
}

export namespace MeterGroupLabel {
  export type State = MeterGroupLabelState
  export type Props = MeterGroupLabelProps
}

/**
 * Contains the indicators and represents the whole capacity.
 * Renders a `<div>` element.
 */
export function MeterGroupTrack(props: MeterGroupTrackProps): JSX.Element {
  return createComponent(meterGroupParts.Track, props as never)
}

export interface MeterGroupTrackState extends MeterGroupRootState {}

export interface MeterGroupTrackProps
  extends
    PartProps<MeterGroupTrackState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace MeterGroupTrack {
  export type State = MeterGroupTrackState
  export type Props = MeterGroupTrackProps
}

/**
 * Draws the segment of one value along the track.
 * Renders a `<div>` element.
 */
export function MeterGroupIndicator(props: MeterGroupIndicatorProps): JSX.Element {
  return createComponent(meterGroupParts.Indicator, props as never)
}

export interface MeterGroupIndicatorState extends RangeGroupIndicatorState {}

export interface MeterGroupIndicatorProps
  extends
    PartProps<MeterGroupIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The position in `value` of the amount this segment draws.
   */
  index: number
}

export namespace MeterGroupIndicator {
  export type State = MeterGroupIndicatorState
  export type Props = MeterGroupIndicatorProps
}
