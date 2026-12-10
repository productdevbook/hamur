# Time Field

A time of day typed in segments, hour, minute, optionally seconds and a day period, each one a spinbutton, with a button that clears them all.

## Usage

Put a `TimeFieldInput` and a `TimeFieldClear` inside `TimeField`, and a `FieldLabel` above it. Without children, `TimeFieldInput` renders every segment, styled; pass your own children to place them yourself, drawing each with `TimeFieldSegment`. Values are strings such as `14:30`, `14:30:15` or `14:30:15.250`. `hourCycle` chooses 12 or 24 hours and `granularity` how fine the segments go. The keys, the typing, the limits and the form value come from the headless [Time Field](/docs/time-field).

## Examples

| Example | Shows                                                          |
| ------- | -------------------------------------------------------------- |
| Default | A start time under its label in 12 hours, with a Clear button. |

## Notes

It looks as [Date Field](/ui/components/date-field) does: [Input](/ui/components/input)'s box, the focused segment filled, an empty one dimmed to its placeholder and an invalid one underlined with a dashed line. This item takes Base UI's component ID as its slug and one name per Base UI part.
