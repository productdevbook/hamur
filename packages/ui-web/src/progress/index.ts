import { getProgressValueChildren, progressPrimitive, progressTags } from '@hamur/ui-core/progress'
import { defineParts } from '../internals/primitive'
import { rangeRoot, rangeValue } from '../internals/range'

const parts = defineParts(progressPrimitive, progressTags, {
  parts: { root: rangeRoot, value: rangeValue(getProgressValueChildren) },
})

/** Displays the status of a task that takes a long time: `<hamur-progress>` and its parts. */
export const Progress = {
  Root: parts.Root,
  Track: parts.Track,
  Indicator: parts.Indicator,
  Value: parts.Value,
  Label: parts.Label,
}
