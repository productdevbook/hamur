import { durationFieldPrimitive, durationFieldTags } from '@hamur/ui-dom/duration-field'
import type { Elements } from '../internals/primitive'
import { defineSegmentField } from '../internals/segment-field'

const parts: Elements<typeof durationFieldPrimitive, typeof durationFieldTags> = defineSegmentField(
  durationFieldPrimitive,
  durationFieldTags,
)

/**
 * A length of time in segments (days, hours, minutes, seconds, milliseconds):
 * `<hamur-duration-field>` around a `<hamur-duration-field-input>`, which renders one
 * `<hamur-duration-field-segment>` per segment (a spin button `<input>`, or a `<span>` for a
 * literal), and a `<hamur-duration-field-clear>` around your `<button>`. Form-associated with no
 * hidden input: it submits the ISO 8601 duration under its `name`, and adds its value text as its
 * next sibling.
 */
export const DurationField: Pick<
  Elements<typeof durationFieldPrimitive, typeof durationFieldTags>,
  'Root' | 'Input' | 'Segment' | 'Clear'
> = {
  Root: parts.Root,
  Input: parts.Input,
  Segment: parts.Segment,
  Clear: parts.Clear,
}
