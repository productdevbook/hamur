# TimeField

## Intro

A time of day typed in segments: hour, minute, optional seconds and, in a 12-hour cycle, a day period (AM or PM). Each segment is a real input, as in [DateField](date-field). The value is a string in the HTML time form: `'14:30'`, `'14:30:15'` with seconds, `'14:30:15.250'` with milliseconds. It is always on the 24-hour clock whatever the segments show: typing 2, 30 and p in a 12-hour field reports `'14:30'`, 12 AM is `'00:30'` and 12 PM is `'12:30'`. `onValueChange` is never called with a partial time; `onIncompleteChange` reports the numbers typed so far.

`hourCycle` is 12 or 24 and follows `locale` when unset (`en-US` is 12, `de-DE` 24). `granularity` sets the finest segment, `'hour'`, `'minute'` (the default), `'second'` or `'millisecond'`; `step` is in seconds as on a native time input, and its default of 60 hides the seconds, while a smaller step shows them. `min` and `max` mark a time outside them invalid without blocking the typing, and a `min` after `max` is a range that wraps across midnight (22:00 to 06:00 is a night shift), as on a native time input. Not in this version: time zones, a TimeRangeField, custom format strings and a single tab stop.

## Pattern

Group of spin buttons (APG date picker spin button example), one real input per segment

## Keyboard

| Keys                                | Does                                                                                                          | Part    | Test                                                                                                                    |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------- |
| Digits                              | Types into the segment and moves on when it is full: in a 12-hour cycle the hour 1 waits for 10 to 12         | Segment | `../behavior-tests/src/time-field/TimeField.test.tsx` "the hour 1 waits in a 12-hour cycle and 2 advances"              |
| `A`, `P`                            | On the day period, set AM or PM; other letters are ignored                                                    | Segment | `../behavior-tests/src/time-field/TimeField.test.tsx` "typing a in the day period gives the morning"                    |
| `ArrowUp`, `ArrowDown`              | Step the segment by one, or the minute and second by `step` when it divides evenly; on the day period, toggle | Segment | `../behavior-tests/src/time-field/TimeField.test.tsx` "ArrowUp on the day period toggles it and keeps the minute"       |
| `PageUp`, `PageDown`                | Step the hour by 6 and the minute and second by 15                                                            | Segment | `../behavior-tests/src/time-field/TimeField.test.tsx` "PageUp moves the hour by 6 and the minute by 15"                 |
| `Home`, `End`                       | Set the segment to its smallest or largest number                                                             | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "Home and End set the segment to its smallest and largest number" |
| `ArrowLeft`, `ArrowRight`           | Move to the previous or next segment, swapped in right to left                                                | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "ArrowRight and ArrowLeft move between the editable segments"     |
| `Backspace`                         | Deletes the last digit; on an empty segment, moves to the previous one                                        | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "Backspace on an empty segment moves to the previous one"         |
| `Delete`                            | Clears the segment                                                                                            | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "Delete clears the segment"                                       |
| `Enter`, `Escape`                   | Not captured: Enter submits the form, Escape is left to a dialog around the field                             | Segment | `../behavior-tests/src/time-field/TimeField.test.tsx` "fires no change for Enter"                                       |
| `Control`, `Meta`, `Alt` with a key | Untouched: copy, undo and the browser's shortcuts work                                                        | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "leaves $name with an arrow key untouched"                        |

## Accessibility

| Part    | Sets                                                                                                                                                | So that                                                        |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Root    | `role="group"`, `aria-labelledby` the Field label and a visually hidden text of the full time                                                       | tabbing in reads "Start time, 2:30 PM" once                    |
| Segment | `role="spinbutton"`, `aria-label` the segment's name, `aria-valuenow` when filled, `aria-valuetext` for a 12-hour hour with its period, and "Empty" | the hour is read "2 PM", not "2", and an empty segment says so |
| Segment | `inputmode="numeric"` on the numbers and `inputmode="text"` on the day period                                                                       | a phone shows digits for the numbers and letters for AM and PM |
| Segment | `aria-invalid` and `aria-errormessage` when the time is invalid                                                                                     | the error is on the element that has focus                     |
| Clear   | `aria-label` "Clear" (from `labels`), `tabindex="-1"`                                                                                               | the button is named and adds no tab stop                       |

- Forms: one visually hidden native `input type="time"` carries `name`, `required`, `min`, `max` and `step`; a partial time sets a custom validity message, so it blocks the submit. The segments never submit.
- `locale` (default `'en-US'`) sets the order, the separators, the digits and the day period strings; `ja-JP` puts the period before the hour.
- Target size and zoom: segments of 32 CSS px high and at least two characters wide at a 16 px font in the examples (WCAG 2.5.8; iOS Safari zooms on smaller text inputs).

## Focus order

1. Each editable segment is a tab stop: hour, minute, second, then the day period in `en-US`.
2. A full segment moves focus on unless `autoAdvance` is `false`.
3. Clear is out of the tab order.

## Or something else

| Component                        | Pick it when                                                                     |
| -------------------------------- | -------------------------------------------------------------------------------- |
| [Input](input)                   | segmenting is not needed: a native `type="time"` gives the browser's own control |
| [Select](select)                 | the choice is among a few fixed slots, such as every half hour                   |
| [DateTimeField](date-time-field) | the value is a date and a time                                                   |

## Examples

| Example       | How                                                                                                                                 |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `hero`        | `hourCycle={12}` in `en-US`: hour, minute and the AM/PM segment, with the Input's children as a function of the segments and Clear. |
| `24h-seconds` | `hourCycle={24}` and `granularity="second"`: hour, minute and second, and the value beneath reads `14:30:15`.                       |
| `picker`      | A [Popover](popover) with a [Listbox](listbox) of times every 15 minutes, opened from a button in the field: the recipe below.      |

**Time picker.** There is no TimePicker part: a time is a short list, so it is a composition of parts that already exist. The field keeps `value` and `onValueChange`; a Popover trigger sits inside the field next to the segments and opens a popup that holds a Listbox of the times at a step, here 15 minutes (96 options of `'00:00'` to `'23:45'`). The same value goes to the Listbox, so the option equal to the field's time is selected and holds the tab stop, which is where focus lands when the popup opens; a typed time off the step selects none. Picking an option (a press, or Enter on it) sets the field and closes the popup, and Escape closes it without a change. Both return focus to the trigger. The popup is a dialog named "Choose a time" holding a listbox named "Times", the shape of the APG date picker dialog; the field stays a group of spin buttons, so a time can still be typed. The note is in `docs/design/log/time-picker.md`.

## Animation

TimeField has no open or close state to animate; style `data-focused`, `data-invalid` and `data-incomplete` on the Root, and the focused segment, directly.
