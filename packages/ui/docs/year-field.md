# Year Field

A year typed in one segment, a spinbutton, with a button that clears it.

## Usage

Put a `YearFieldInput` and a `YearFieldClear` inside `YearField`, and a `FieldLabel` above it. Without children, `YearFieldInput` renders the segment, styled; pass your own children to place it yourself with `YearFieldSegment`. Values are strings such as `2026`. The keys, the typing, the limits, the form value and the validity come from the headless [Year Field](/docs/year-field).

## Examples

| Example | Shows                                              |
| ------- | -------------------------------------------------- |
| Default | A birth year under its label, with a Clear button. |

## Notes

It looks as [Date Field](/ui/components/date-field) does: [Input](/ui/components/input)'s box, the focused segment filled, an empty one dimmed to its placeholder and an invalid one underlined with a dashed line. This item takes Base UI's component ID as its slug and one name per Base UI part.
