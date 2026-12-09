import { timeFieldPrimitive, timeFieldTags } from '@hamur/ui-dom/time-field'
import type { Elements } from '../internals/primitive'
import { defineSegmentField } from '../internals/segment-field'

const parts: Elements<typeof timeFieldPrimitive, typeof timeFieldTags> = defineSegmentField(
  timeFieldPrimitive,
  timeFieldTags,
)

/**
 * A time of day in segments (hour, minute, optional seconds, day period): `<hamur-time-field>` around a `<hamur-time-field-input>`, which renders one
 * `<hamur-time-field-segment>` per segment (a spin button `<input>`, or a `<span>` for a literal),
 * and a `<hamur-time-field-clear>` around your `<button>`. Form-associated with no hidden input: it
 * submits the value under its `name`, and adds its value text as its next sibling.
 */
export const TimeField: Pick<
  Elements<typeof timeFieldPrimitive, typeof timeFieldTags>,
  'Root' | 'Input' | 'Segment' | 'Clear'
> = {
  Root: parts.Root,
  Input: parts.Input,
  Segment: parts.Segment,
  Clear: parts.Clear,
}
