# Duration Field

Enter elapsed time in hours, minutes or seconds.

## Usage

Put `DurationFieldInput` and `DurationFieldClear` inside `DurationField`. Set `defaultValue` to an ISO 8601 duration such as `PT1H30M`. Choose the first unit with `largestUnit` and the last with `granularity`. The input renders each `DurationFieldSegment` in order. See the headless [Duration Field](/docs/duration-field) for the full API.

## Examples

| Example | Shows                                       |
| ------- | ------------------------------------------- |
| Default | A labelled travel time with a Clear button. |
