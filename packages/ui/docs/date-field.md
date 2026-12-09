# Date Field

A date typed in segments, month, day and year in the order of the locale, each one a spinbutton, with a button that clears them all.

## Usage

Put a `DateFieldInput` and a `DateFieldClear` inside `DateField`, and a `FieldLabel` above it. Without children, `DateFieldInput` renders every segment, in the locale's order and styled; pass your own children to place them yourself, drawing each with `DateFieldSegment`. Values are ISO 8601 strings such as `2026-11-07`, reported only once every segment is filled. The keys, the typing, the limits, the form value and the validity come from the headless [Date Field](/docs/date-field).

## Examples

| Example | Shows                                                       |
| ------- | ----------------------------------------------------------- |
| Default | A due date under its label, filled in, with a Clear button. |

## Notes

The box is [Input](/ui/components/input)'s: the same height, border, radius and focus ring, which shows while any segment holds focus, and the same ring in the destructive color while the field is invalid. The focused segment is filled as a menu item is, an empty one shows its placeholder in the muted color, and an invalid one is underlined with a dashed line. The Clear button is a ghost icon button, hidden while no segment has a value. This item takes Base UI's component ID as its slug and one name per Base UI part.
