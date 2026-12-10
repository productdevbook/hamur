import { yearFieldPrimitive, yearFieldTags } from '@hamur/ui-dom/year-field'
import type { Elements } from '../internals/primitive'
import { defineSegmentField } from '../internals/segment-field'

const parts: Elements<typeof yearFieldPrimitive, typeof yearFieldTags> = defineSegmentField(
  yearFieldPrimitive,
  yearFieldTags,
)

/**
 * A year in one segment: `<hamur-year-field>` around a `<hamur-year-field-input>`, which renders one
 * `<hamur-year-field-segment>` per segment (a spin button `<input>`, or a `<span>` for a literal),
 * and a `<hamur-year-field-clear>` around your `<button>`. Form-associated with no hidden input: it
 * submits the value under its `name`, and adds its value text as its next sibling.
 */
export const YearField: Pick<
  Elements<typeof yearFieldPrimitive, typeof yearFieldTags>,
  'Root' | 'Input' | 'Segment' | 'Clear'
> = {
  Root: parts.Root,
  Input: parts.Input,
  Segment: parts.Segment,
  Clear: parts.Clear,
}
