import { getMeterValueChildren, meterPrimitive, meterTags } from '@hamur/ui-core/meter'
import type { MeterOptions } from '@hamur/ui-core/meter'
import { getRangeLocale } from '@hamur/ui-core'
import { createBareParts } from '../primitive'
import { rangeRoot, rangeValue } from '../range'

export interface MeterRootState {}
export type MeterValueState = MeterRootState
export type MeterLabelState = MeterRootState
export type MeterTrackState = MeterRootState
export type MeterIndicatorState = MeterRootState

const parts = createBareParts(meterPrimitive, meterTags, rangeRoot)

/**
 * Groups all parts of the meter and provides the value for screen readers.
 * Renders a `<div>` element.
 */
export const MeterRoot = parts.Root

/** Contains the meter indicator and represents the entire range of the meter. Renders a `<div>` element. */
export const MeterTrack = parts.Track

/** Visualizes the position of the value along the range. Renders a `<div>` element. */
export const MeterIndicator = parts.Indicator

/** An accessible label for the meter. Renders a `<span>` element. */
export const MeterLabel = parts.Label

/**
 * A text element displaying the current value. Renders a `<span>` element. The default slot is
 * called with `(formattedValue, value)`, as upstream's function child.
 */
export const MeterValue = rangeValue(meterPrimitive, meterTags.value, (instance, slot) => {
  const options = instance.options as MeterOptions
  return getMeterValueChildren(
    options,
    getRangeLocale(options.locale, instance.state.hydrated),
    slot,
  )
})

export const Meter = {
  Root: MeterRoot,
  Track: MeterTrack,
  Indicator: MeterIndicator,
  Value: MeterValue,
  Label: MeterLabel,
}
