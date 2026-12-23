# DurationField

## Intro

A length of time typed in segments, such as 1 hr 30 min. Each segment is a real input, as in [DateField](date-field), with the unit written beside it. The value is an ISO 8601 duration string such as `'PT1H30M'` or `'P2DT3H'`, `'PT0S'` for zero and `null` for empty. It is balanced to `largestUnit` (hours by default): 90 minutes is reported as `'PT1H30M'`, and two days as `'PT48H'`, never `'P2D'`. A controlled value written another way is shown balanced and is not reported back until the user edits it. An empty segment counts as 0 once another is filled, so typing 30 minutes reports `'PT30M'`. `durationToMilliseconds` and `durationFromMilliseconds` from `@hamur/ui-core` convert to and from a number.

`largestUnit` is `'days'`, `'hours'`, `'minutes'` or `'seconds'`, and `granularity`, the finest segment, is `'hour'`, `'minute'`, `'second'` or `'millisecond'`; without it the minute is the finest, or a smaller unit when `step` (in seconds) needs one. `step` sets how far an arrow key moves and does not make a value invalid. It is a whole number of one segment's unit and fits that segment, such as 30, 900 or 3600: with 90 or 5400 the arrow keys move by 1 and the field warns in development. `min` and `max` are duration strings: a value outside them is marked invalid without blocking the typing. The first segment ends at `max`, or at 999 without one. `unitDisplay` is `'short'`, `'narrow'` or `'none'`; `'none'` shows `1:30:00`, and the page must then say which units those are.

For a single unit, such as a timeout in minutes, a [NumberField](number-field) or `<input type="number">` is enough. The platform has no input for a duration: `<input type="time">` holds a time of day, not a length. Not in this version: weeks, months, years, negative durations and typed text such as "1h 30m".

## Pattern

Group of spin buttons, one real input per segment

## Keyboard

| Keys | Does | Part | Test |
| --- | --- | --- | --- |
| Digits | Types into the segment and moves on when no further digit fits | Segment | `../behavior-tests/src/duration-field/DurationField.test.tsx` "moves on from the top segment after three digits without a max" |
| `:`, `.`, space | Move on from a filled segment; after a segment that moved on by itself they do nothing | Segment | `../behavior-tests/src/duration-field/DurationField.test.tsx` "moves on from a filled segment with \"%s\"" |
| `ArrowUp`, `ArrowDown` | Step by one, or by `step`. A lower segment wraps without carrying; the first one stops at its ends | Segment | `../behavior-tests/src/duration-field/DurationField.test.tsx` "wraps a lower segment without carrying" |
| `PageUp`, `PageDown` | Step days by 7, hours by 6, minutes and seconds by 15 | Segment | `../behavior-tests/src/duration-field/DurationField.test.tsx` "moves by PageUp, Home and End" |
| `Home`, `End` | Set the segment to its smallest or largest number | Segment | `../behavior-tests/src/duration-field/DurationField.test.tsx` "stops the top segment at both ends" |
| `ArrowLeft`, `ArrowRight` | Move to the previous or next segment, swapped in right to left | Segment | `../behavior-tests/src/duration-field/DurationField.test.tsx` "swaps ArrowLeft and ArrowRight inside a right-to-left DirectionProvider" |
| `Backspace` | Deletes the last digit; on an empty segment, moves to the previous one | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "Backspace on an empty segment moves to the previous one" |
| `Delete` | Clears the segment | Segment | `../behavior-tests/src/duration-field/DurationField.test.tsx` "is null once every segment is cleared" |

`Enter` and `Escape` are not captured, and shortcuts with `Control`, `Meta` or `Alt` are left to the browser.

## Paste

A duration string (`PT90M`), or exactly as many numbers as there are segments (`1:30`), fills the field. A pasted string keeps units finer than the segments, as a value does, until the next edit. Text with letters or a leading minus is ignored, as is a set with a number too large for its segment. Digits that are not a whole set are typed into the focused segment.

## Accessibility

| Part | Sets | So that |
| --- | --- | --- |
| Root | `role="group"`, `aria-labelledby` the Field label and a visually hidden text of the whole duration | tabbing in reads "Session length, 1 hour, 30 minutes" |
| Segment | `role="spinbutton"`, `aria-label` the unit's name, `aria-valuenow` when filled, `aria-valuetext` the number with its unit, and "Empty" | the unit is read with the number |
| Segment | `inputmode="numeric"` | a phone shows digits |
| Segment | `aria-invalid` and `aria-errormessage` when the duration is invalid | the error is on the element that has focus |
| Literal | `aria-hidden` | the unit words are not read twice |
| Clear | `aria-label` "Clear" (from `labels`), `tabindex="-1"` | the button is named and adds no tab stop |

- Forms: one visually hidden `input type="text"` carries `name`, the duration string and `required`. Outside `min` and `max` it has a custom validity message (`labels.outOfRange`), so it blocks the submit. A form reset restores `defaultValue`.
- `locale` (default `'en-US'`) sets the unit words, the separators and the digits. The server renders the same markup as the browser.
- Target size and zoom: segments of 32 CSS px high at a 16 px font in the examples (WCAG 2.5.8; iOS Safari zooms on smaller text inputs).

## Focus order

1. Each segment is a tab stop, the largest unit first.
2. A full segment moves focus on unless `autoAdvance` is `false`.
3. Clear is out of the tab order.

## Or something else

| Component | Pick it when |
| --- | --- |
| [NumberField](number-field) | there is one unit |
| [TimeField](time-field) | the value is a time of day |
| [Timer](timer) | a duration counts down or up |

## Examples

| Example | How |
| --- | --- |
| `hero` | hours and minutes with a `defaultValue`, the Input's children as a function of the segments, and Clear. |
| `units` | `largestUnit="days"`, minutes down to milliseconds, and `unitDisplay="none"` with the units named in the label. |
| `form` | `required` and `max="PT12H"` inside Field and Form. |

## Animation

DurationField has no open or close state to animate; style `data-focused` and `data-invalid` on the Root and the focused segment directly.
