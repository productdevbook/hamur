import type { RangeGroupIndicatorState, RangeGroupItemState, RangeGroupState } from '@hamur/ui-core'
import {
  meterGroupItemPrimitive,
  meterGroupItemTags,
  meterGroupPrimitive,
  meterGroupTags,
  getMeterGroupItemValueChildren,
  getMeterGroupValueChildren,
} from '@hamur/ui-dom/meter-group'
import { createBareParts, injectInstance } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { rangeRoot } from '../range'
import { useFormatLocale } from '../server'

export interface MeterGroupRootState extends RangeGroupState {}
export type MeterGroupLabelState = MeterGroupRootState
export type MeterGroupValueState = MeterGroupRootState
export type MeterGroupTrackState = MeterGroupRootState
export interface MeterGroupIndicatorState extends RangeGroupIndicatorState {}
export interface MeterGroupItemState extends RangeGroupItemState {}

/** The item is given its group's instance. */
const item: RootCapability = {
  props: {},
  before() {
    const root = injectInstance(meterGroupPrimitive)
    if (!root) {
      throw new Error(
        'Base UI: MeterGroupRootContext is missing. MeterGroup parts must be placed within <MeterGroup.Root>.',
      )
    }
    return () => ({ root })
  },
  setup: rangeRoot.setup,
}

type Locale = { locale?: Intl.LocalesArgument }

/** The group's Value formats with `en-US` until hydrated. */
const valueLife: PartLife = (instance) => {
  const locale = useFormatLocale(() => (instance.options as Locale).locale)
  return {
    children: (slot) => () =>
      getMeterGroupValueChildren(instance.options, locale.value, slot as never) as never,
  }
}

/** The Item's Value formats with the group's locale, `en-US` until hydrated. */
const itemValueLife: PartLife = (instance) => {
  const locale = useFormatLocale(
    () => (instance.state as { root?: { options: Locale } }).root?.options.locale,
  )
  return {
    children: (slot) => () =>
      getMeterGroupItemValueChildren(instance, locale.value, slot as never) as never,
  }
}

const parts = createBareParts(meterGroupPrimitive, meterGroupTags, undefined, { value: valueLife })
const itemParts = createBareParts(meterGroupItemPrimitive, meterGroupItemTags, item, {
  value: itemValueLife,
})

/**
 * Groups the parts of the meter group and names the group for screen readers.
 * Renders a `<div>` element.
 */
export const MeterGroupRoot = parts.Root

/** An accessible label for the group. Renders a `<span>` element. */
export const MeterGroupLabel = parts.Label

/**
 * A text element displaying the total. Renders a `<span>` element. The default slot is called
 * with `(formattedValue, value)`, as the mirror's function child.
 */
export const MeterGroupValue = parts.Value

/** Contains the indicators and represents the whole range. Renders a `<div>` element. */
export const MeterGroupTrack = parts.Track

/** Visualizes the value at `index` as a segment of the track. Renders a `<div>` element. */
export const MeterGroupIndicator = parts.Indicator

/**
 * One value of the group, as a `meter` from `0` to `max`. Renders a `<div>` element. Its
 * `ItemLabel` and `ItemValue` are Meter's `Label` and `Value`.
 */
export const MeterGroupItem = itemParts.Root

/** The group's copy of Meter's `Label`, which reads the Item. Renders a `<span>` element. */
export const MeterGroupItemLabel = itemParts.Label

/** The group's copy of Meter's `Value`, which reads the Item. Renders a `<span>` element. */
export const MeterGroupItemValue = itemParts.Value

export const MeterGroup = {
  Root: MeterGroupRoot,
  Label: MeterGroupLabel,
  Value: MeterGroupValue,
  Track: MeterGroupTrack,
  Indicator: MeterGroupIndicator,
  Item: MeterGroupItem,
  ItemLabel: MeterGroupItemLabel,
  ItemValue: MeterGroupItemValue,
}
