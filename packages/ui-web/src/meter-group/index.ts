import {
  getMeterGroupItemValueChildren,
  getMeterGroupValueChildren,
  meterGroupItemPrimitive,
  meterGroupItemTags,
  meterGroupPrimitive,
  meterGroupTags,
} from '@hamur/ui-dom/meter-group'
import { defineParts } from '../internals/primitive'
import { rangeGroupItemParts, rangeGroupParts } from '../internals/range-group'

type Values = HTMLElement & { value?: readonly number[] }

// The group is defined first: an Item reads its group's instance when it upgrades.
const groupParts = rangeGroupParts(getMeterGroupValueChildren)
const group = defineParts(meterGroupPrimitive, meterGroupTags, {
  parts: {
    ...groupParts,
    // `value` is required and a property: until the page sets it, the group has no entries.
    root: { ...groupParts.root, options: (host) => ({ value: (host as Values).value ?? [] }) },
  },
})
const item = defineParts(meterGroupItemPrimitive, meterGroupItemTags, {
  parts: rangeGroupItemParts('meter-group', getMeterGroupItemValueChildren),
})

/** Displays several values that share one capacity: `<hamur-meter-group>` and its parts. */
export const MeterGroup = {
  Root: group.Root,
  Label: group.Label,
  Value: group.Value,
  Track: group.Track,
  Indicator: group.Indicator,
  Item: item.Root,
  ItemLabel: item.Label,
  ItemValue: item.Value,
}
