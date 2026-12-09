import { dateTimeFieldPrimitive, dateTimeFieldTags } from '@hamur/ui-dom/date-time-field'
import type { Elements } from '../internals/primitive'
import { defineSegmentField } from '../internals/segment-field'

const parts: Elements<typeof dateTimeFieldPrimitive, typeof dateTimeFieldTags> = defineSegmentField(
  dateTimeFieldPrimitive,
  dateTimeFieldTags,
)

/**
 * A date and a time in segments: `<hamur-date-time-field>` around a `<hamur-date-time-field-input>`, which renders one
 * `<hamur-date-time-field-segment>` per segment (a spin button `<input>`, or a `<span>` for a literal),
 * and a `<hamur-date-time-field-clear>` around your `<button>`. Form-associated with no hidden input: it
 * submits the value under its `name`, and adds its value text as its next sibling.
 */
export const DateTimeField: Pick<
  Elements<typeof dateTimeFieldPrimitive, typeof dateTimeFieldTags>,
  'Root' | 'Input' | 'Segment' | 'Clear'
> = {
  Root: parts.Root,
  Input: parts.Input,
  Segment: parts.Segment,
  Clear: parts.Clear,
}
