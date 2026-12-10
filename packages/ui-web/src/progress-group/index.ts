import {
  getProgressGroupItemValueChildren,
  getProgressGroupValueChildren,
  progressGroupItemPrimitive,
  progressGroupItemTags,
  progressGroupPrimitive,
  progressGroupTags,
} from '@hamur/ui-dom/progress-group'
import { defineParts } from '../internals/primitive'
import { rangeGroupItemParts, rangeGroupParts } from '../internals/range-group'

// The group is defined first: an Item reads its group's instance when it upgrades.
const group = defineParts(progressGroupPrimitive, progressGroupTags, {
  parts: rangeGroupParts(getProgressGroupValueChildren),
})
const item = defineParts(progressGroupItemPrimitive, progressGroupItemTags, {
  parts: rangeGroupItemParts('progress-group', getProgressGroupItemValueChildren),
})

/** Displays the progress of the parts of one task: `<hamur-progress-group>` and its parts. */
export const ProgressGroup = {
  Root: group.Root,
  Label: group.Label,
  Value: group.Value,
  Track: group.Track,
  Indicator: group.Indicator,
  Item: item.Root,
  ItemLabel: item.Label,
  ItemValue: item.Value,
}
