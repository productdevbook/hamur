import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  ProgressGroupGetAriaValueText,
  RangeGroupIndicatorState,
  RangeGroupState,
  ProgressState,
} from '@hamur/ui-core'
import { progressGroupPrimitive, progressGroupTags } from '@hamur/ui-dom/progress-group'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

export const progressGroupParts = createParts(progressGroupPrimitive, progressGroupTags)

/**
 * Groups the progress bars of the parts of one task, named by its label.
 * Renders a `<div>` element.
 */
export function ProgressGroupRoot(props: ProgressGroupRootProps): JSX.Element {
  return createComponent(progressGroupParts.Root, props as never)
}

export interface ProgressGroupRootState extends ProgressState, RangeGroupState {}

export interface ProgressGroupRootProps
  extends
    PartProps<ProgressGroupRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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
export function ProgressGroupLabel(props: ProgressGroupLabelProps): JSX.Element {
  return createComponent(progressGroupParts.Label, props as never)
}

export interface ProgressGroupLabelState extends ProgressGroupRootState {}

export interface ProgressGroupLabelProps
  extends
    PartProps<ProgressGroupLabelState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
}

export namespace ProgressGroupLabel {
  export type State = ProgressGroupLabelState
  export type Props = ProgressGroupLabelProps
}

/**
 * Contains the indicators and represents the whole capacity.
 * Renders a `<div>` element.
 */
export function ProgressGroupTrack(props: ProgressGroupTrackProps): JSX.Element {
  return createComponent(progressGroupParts.Track, props as never)
}

export interface ProgressGroupTrackState extends ProgressGroupRootState {}

export interface ProgressGroupTrackProps
  extends
    PartProps<ProgressGroupTrackState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ProgressGroupTrack {
  export type State = ProgressGroupTrackState
  export type Props = ProgressGroupTrackProps
}

/**
 * Draws the segment of one value along the track; no size while indeterminate.
 * Renders a `<div>` element.
 */
export function ProgressGroupIndicator(props: ProgressGroupIndicatorProps): JSX.Element {
  return createComponent(progressGroupParts.Indicator, props as never)
}

export interface ProgressGroupIndicatorState
  extends ProgressGroupRootState, RangeGroupIndicatorState {}

export interface ProgressGroupIndicatorProps
  extends
    PartProps<ProgressGroupIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The position in `value` of the amount this segment draws.
   */
  index: number
}

export namespace ProgressGroupIndicator {
  export type State = ProgressGroupIndicatorState
  export type Props = ProgressGroupIndicatorProps
}
