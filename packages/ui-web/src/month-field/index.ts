import { monthFieldPrimitive, monthFieldTags } from '@hamur/ui-dom/month-field'
import type { Elements } from '../internals/primitive'
import { defineSegmentField } from '../internals/segment-field'

const parts: Elements<typeof monthFieldPrimitive, typeof monthFieldTags> = defineSegmentField(
  monthFieldPrimitive,
  monthFieldTags,
)

/**
 * A month in segments (month and year in the locale's order): `<hamur-month-field>` around a `<hamur-month-field-input>`, which renders one
 * `<hamur-month-field-segment>` per segment (a spin button `<input>`, or a `<span>` for a literal),
 * and a `<hamur-month-field-clear>` around your `<button>`. Form-associated with no hidden input: it
 * submits the value under its `name`, and adds its value text as its next sibling.
 */
export const MonthField: Pick<
  Elements<typeof monthFieldPrimitive, typeof monthFieldTags>,
  'Root' | 'Input' | 'Segment' | 'Clear'
> = {
  Root: parts.Root,
  Input: parts.Input,
  Segment: parts.Segment,
  Clear: parts.Clear,
}
