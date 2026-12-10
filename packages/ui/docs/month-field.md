# Month Field

A month and a year typed in segments, in the order of the locale, each one a spinbutton, with a button that clears them both.

## Usage

Put a `MonthFieldInput` and a `MonthFieldClear` inside `MonthField`, and a `FieldLabel` above it. Without children, `MonthFieldInput` renders every segment, in the locale's order and styled; pass your own children to place them yourself, drawing each with `MonthFieldSegment`. Values are strings such as `2026-11`, reported only once both segments are filled. The keys, the typing, the limits, the form value and the validity come from the headless [Month Field](/docs/month-field).

## Examples

| Example | Shows                                               |
| ------- | --------------------------------------------------- |
| Default | A card expiry under its label, with a Clear button. |

## Notes

It looks as [Date Field](/ui/components/date-field) does: [Input](/ui/components/input)'s box, the focused segment filled, an empty one dimmed to its placeholder and an invalid one underlined with a dashed line. This item takes Base UI's component ID as its slug and one name per Base UI part.
