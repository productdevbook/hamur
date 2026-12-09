import { getMeterValueChildren, meterPrimitive, meterTags } from '@hamur/ui-core/meter'
import { defineParts } from '../internals/primitive'
import { rangeRoot, rangeValue } from '../internals/range'

const parts = defineParts(meterPrimitive, meterTags, {
  parts: { root: rangeRoot, value: rangeValue(getMeterValueChildren) },
})

/** A graphical display of a numeric value within a range: `<hamur-meter>` and its parts. */
export const Meter = {
  Root: parts.Root,
  Track: parts.Track,
  Indicator: parts.Indicator,
  Value: parts.Value,
  Label: parts.Label,
}
