import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { meterPrimitive, meterTags } from '@hamur/ui-core/meter'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'
import { withRangePresentation } from '../internals/range'

const parts = createParts(meterPrimitive, meterTags)

/**
 * Groups all parts of the meter and provides the value for screen readers.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Meter](https://base-ui.com/react/components/meter)
 */
export function MeterRoot(props: MeterRootProps): JSX.Element {
  return createComponent(parts.Root, withRangePresentation(props) as never)
}

export interface MeterRootState {}

export interface MeterRootProps
  extends
    PartProps<MeterRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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
export function MeterTrack(props: MeterTrackProps): JSX.Element {
  return createComponent(parts.Track, props as never)
}

export interface MeterTrackState extends MeterRootState {}

export interface MeterTrackProps
  extends
    PartProps<MeterTrackState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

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
export function MeterIndicator(props: MeterIndicatorProps): JSX.Element {
  return createComponent(parts.Indicator, props as never)
}

export interface MeterIndicatorState extends MeterRootState {}

export interface MeterIndicatorProps
  extends
    PartProps<MeterIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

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
export function MeterLabel(props: MeterLabelProps): JSX.Element {
  return createComponent(parts.Label, props as never)
}

export interface MeterLabelState extends MeterRootState {}

export interface MeterLabelProps
  extends
    PartProps<MeterLabelState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
}

export namespace MeterLabel {
  export type State = MeterLabelState
  export type Props = MeterLabelProps
}
