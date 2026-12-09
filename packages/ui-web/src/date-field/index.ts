import { dateFieldPrimitive, dateFieldTags } from '@hamur/ui-dom/date-field'
import type { Elements } from '../internals/primitive'
import { defineSegmentField } from '../internals/segment-field'

const parts: Elements<typeof dateFieldPrimitive, typeof dateFieldTags> = defineSegmentField(
  dateFieldPrimitive,
  dateFieldTags,
)

/**
 * A date in segments (month, day and year in the locale's order): `<hamur-date-field>` around a `<hamur-date-field-input>`, which renders one
 * `<hamur-date-field-segment>` per segment (a spin button `<input>`, or a `<span>` for a literal),
 * and a `<hamur-date-field-clear>` around your `<button>`. Form-associated with no hidden input: it
 * submits the value under its `name`, and adds its value text as its next sibling.
 */
export const DateField: Pick<
  Elements<typeof dateFieldPrimitive, typeof dateFieldTags>,
  'Root' | 'Input' | 'Segment' | 'Clear'
> = {
  Root: parts.Root,
  Input: parts.Input,
  Segment: parts.Segment,
  Clear: parts.Clear,
}
