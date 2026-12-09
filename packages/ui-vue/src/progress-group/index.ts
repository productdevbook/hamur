import type {
  ProgressState,
  RangeGroupIndicatorState,
  RangeGroupItemState,
  RangeGroupState,
} from '@hamur/ui-core'
import {
  progressGroupItemPrimitive,
  progressGroupItemTags,
  progressGroupPrimitive,
  progressGroupTags,
  getProgressGroupItemValueChildren,
  getProgressGroupValueChildren,
} from '@hamur/ui-dom/progress-group'
import { createBareParts, injectInstance } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { rangeRoot } from '../range'
import { useFormatLocale } from '../server'

export interface ProgressGroupRootState extends ProgressState, RangeGroupState {}
export type ProgressGroupLabelState = ProgressGroupRootState
export type ProgressGroupValueState = ProgressGroupRootState
export type ProgressGroupTrackState = ProgressGroupRootState
export interface ProgressGroupIndicatorState extends ProgressState, RangeGroupIndicatorState {}
export interface ProgressGroupItemState extends ProgressState, RangeGroupItemState {}

/** The item is given its group's instance. */
const item: RootCapability = {
  props: {},
  before() {
    const root = injectInstance(progressGroupPrimitive)
    if (!root) {
      throw new Error(
        'Base UI: ProgressGroupRootContext is missing. ProgressGroup parts must be placed within <ProgressGroup.Root>.',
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
      getProgressGroupValueChildren(instance.options, locale.value, slot as never) as never,
  }
}

/** The Item's Value formats with the group's locale, `en-US` until hydrated. */
const itemValueLife: PartLife = (instance) => {
  const locale = useFormatLocale(
    () => (instance.state as { root?: { options: Locale } }).root?.options.locale,
  )
  return {
    children: (slot) => () =>
      getProgressGroupItemValueChildren(instance, locale.value, slot as never) as never,
  }
}

const parts = createBareParts(progressGroupPrimitive, progressGroupTags, undefined, {
  value: valueLife,
})
const itemParts = createBareParts(progressGroupItemPrimitive, progressGroupItemTags, item, {
  value: itemValueLife,
})

/**
 * Groups the parts of the progress group and names the group for screen readers.
 * Renders a `<div>` element.
 */
export const ProgressGroupRoot = parts.Root

/** An accessible label for the group. Renders a `<span>` element. */
export const ProgressGroupLabel = parts.Label

/**
 * A text element displaying the total. Renders a `<span>` element. The default slot is called
 * with `(formattedValue, value)`, as the mirror's function child.
 */
export const ProgressGroupValue = parts.Value

/** Contains the indicators and represents the whole range. Renders a `<div>` element. */
export const ProgressGroupTrack = parts.Track

/** Visualizes the value at `index` as a segment of the track. Renders a `<div>` element. */
export const ProgressGroupIndicator = parts.Indicator

/**
 * One value of the group, as a `meterbar` from `0` to `max`. Renders a `<div>` element. Its
 * `ItemLabel` and `ItemValue` are Progress's `Label` and `Value`.
 */
export const ProgressGroupItem = itemParts.Root

/** The group's copy of Progress's `Label`, which reads the Item. Renders a `<span>` element. */
export const ProgressGroupItemLabel = itemParts.Label

/** The group's copy of Progress's `Value`, which reads the Item. Renders a `<span>` element. */
export const ProgressGroupItemValue = itemParts.Value

export const ProgressGroup = {
  Root: ProgressGroupRoot,
  Label: ProgressGroupLabel,
  Value: ProgressGroupValue,
  Track: ProgressGroupTrack,
  Indicator: ProgressGroupIndicator,
  Item: ProgressGroupItem,
  ItemLabel: ProgressGroupItemLabel,
  ItemValue: ProgressGroupItemValue,
}
