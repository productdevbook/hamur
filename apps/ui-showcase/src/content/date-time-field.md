# DateTimeField

## Intro

A date and a time typed in one row of segments: the date segments of [DateField](date-field) and the time segments of [TimeField](time-field), in the locale's order. The value is a string in the HTML `datetime-local` form, `'2026-11-12T14:30'`, with seconds only when `granularity` asks for them; a value with a space instead of the `T` is accepted too. It is a local date and time with no time zone. `onValueChange` is called only once every segment is filled and the date is real, and with `null` when a complete value loses a segment; `onIncompleteChange` reports the parts typed so far.

`hourCycle`, `granularity` and `step` (in seconds) work as in TimeField; `min`, `max` and `isDateUnavailable` as in DateField, where a value after `max` on the same day is invalid by its time. Not in this version: time zones and daylight saving time, calendars other than the Gregorian one, ranges, custom format strings and a single tab stop.

## Pattern

Group of spin buttons (APG date picker spin button example), one real input per segment

## Keyboard

| Keys                                | Does                                                                                     | Part    | Test                                                                                                                                 |
| ----------------------------------- | ---------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Digits                              | Type into the segment and move on when it is full, from the year into the hour           | Segment | `../behavior-tests/src/date-time-field/DateTimeField.test.tsx` "types a whole date and time and reports it once"                     |
| `ArrowUp`, `ArrowDown`              | Step the segment by one and wrap, without carrying into the next                         | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "ArrowUp and ArrowDown wrap inside the segment without carrying into the next" |
| `PageUp`, `PageDown`                | Step by the segment's page amount: day 7, month 3, year 10, hour 6, minute and second 15 | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "$key moves the $segment by its page amount"                                   |
| `ArrowLeft`, `ArrowRight`           | Move to the previous or next segment, swapped in right to left                           | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "ArrowRight and ArrowLeft move between the editable segments"                  |
| `Backspace`                         | Deletes the last digit; on an empty segment, moves to the previous one                   | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "Backspace on an empty segment moves to the previous one"                      |
| `Enter`, `Escape`                   | Not captured                                                                             | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "does not capture %s"                                                          |
| `Control`, `Meta`, `Alt` with a key | Untouched                                                                                | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "leaves $name with an arrow key untouched"                                     |

## Accessibility

| Part    | Sets                                                                                                   | So that                                                                 |
| ------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Root    | `role="group"`, `aria-labelledby` the Field label and a visually hidden text of the full date and time | tabbing in reads "Meeting, Thursday, November 12, 2026 at 2:30 PM" once |
| Segment | `role="spinbutton"` with its name, range and value, as in DateField and TimeField                      | each part is read on its own, and an empty one says "Empty"             |
| Segment | `aria-invalid` and `aria-errormessage` when the value is invalid                                       | the error is on the element that has focus                              |
| Clear   | `aria-label` "Clear" (from `labels`), `tabindex="-1"`                                                  | the button is named and adds no tab stop                                |

- Forms: one visually hidden native `input type="datetime-local"` carries `name`, `required`, `min`, `max` and `step`, and submits the canonical value; a partial value blocks the submit.
- Target size and zoom: segments of 32 CSS px high and at least two characters wide at a 16 px font in the examples. Six segments fit a 390 px wide phone in `en-US`; give the field the full width in a narrow layout.

## Focus order

1. Each editable segment is a tab stop, the date first and then the time in `en-US`.
2. A full segment moves focus on unless `autoAdvance` is `false`; the year moves on to the hour.
3. Clear is out of the tab order.

## Or something else

| Component               | Pick it when                                                                                          |
| ----------------------- | ----------------------------------------------------------------------------------------------------- |
| [Input](input)          | segmenting is not needed: a native `type="datetime-local"` gives the browser's own control            |
| [DateField](date-field) | only the date matters; pair it with a [TimeField](time-field) when the two are chosen separately      |
| [Calendar](calendar)    | the date is easier to choose on a month grid; a DatePicker that pairs a field with it is a later step |

## Examples

| Example       | How                                                                                                                                                               |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`        | Date and time in `en-US` (12-hour, with AM/PM); the value beneath is the ISO string `onValueChange` reports, and it reads none while partial.                     |
| `form`        | Inside Field and Form with `required`: an empty or partial date and time blocks the submit with its message, and a full one submits as `starts=2026-11-12T14:30`. |
| `24h-seconds` | `hourCycle={24}` and `granularity="second"` in `en-GB`: day, month, year, hour, minute and second, and the value reads `2026-11-12T14:30:15`.                     |

## Animation

DateTimeField has no open or close state to animate; style `data-focused`, `data-invalid` and `data-incomplete` on the Root, and the focused segment, directly.
