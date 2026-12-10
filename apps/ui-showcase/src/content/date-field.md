# DateField

## Intro

A date typed in segments, month, day and year in the locale's order, each one a real input. The value is an ISO 8601 string such as `'2026-11-12'`, so it compares with `===`, submits as it is and converts to `Temporal.PlainDate` or a JavaScript date with `new Date(value)` in one line. `onValueChange` is called only with a complete, real date (`2026-02-30` never reaches it) or with `null` when a complete date loses a segment or is cleared; `onIncompleteChange` reports the numbers typed so far while the value is still `null`. For a time of day use [TimeField](time-field), for both [DateTimeField](date-time-field).

Each editable segment is an `input` with `inputmode="numeric"` and the spinbutton role, not a `contenteditable` span or a focusable `div`: soft keyboards, IME commits, dictation, paste and the browser's autofill all deliver text to an input, and in every engine a plain `div` gets none of them. Typing a digit fills the focused segment and moves on once no other digit can follow (month 2 to 9 at once, 1 waits for 10 to 12; the year at four digits). `autoAdvance={false}` keeps focus where it is, for people who need to check each part before they move (WCAG 3.2.2); the examples say how focus moves in text next to the field. Letters act only on the focused segment (WCAG 2.1.4): in the month they pick a month by name (`n o` is November), elsewhere they are ignored.

`min` and `max` mark a date outside them invalid without blocking the typing; `isDateUnavailable` does the same for single dates. `step` is in days. Not in this version: time zones, calendars other than the Gregorian one, years above 9999, ranges (a DateRangeField), partial formats such as month and year, custom format strings, and a single tab stop for the whole field.

## Pattern

Group of spin buttons (APG date picker spin button example), one real input per segment

## Keyboard

| Keys                                       | Does                                                                                                          | Part    | Test                                                                                                                                 |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Digits                                     | Types into the segment and moves on when it is full; Arabic-Indic and full-width digits work too              | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "types a whole date, moving on as each segment completes"                      |
| Letters                                    | In the month, pick a month by its name; other segments ignore them                                            | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "picks a month by its name: n then o is November"                              |
| `ArrowUp`, `ArrowDown`                     | Step the segment by one and wrap, without carrying into the next; an empty one starts from `placeholderValue` | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "ArrowUp and ArrowDown wrap inside the segment without carrying into the next" |
| `PageUp`, `PageDown`                       | Step the day by 7, the month by 3 and the year by 10                                                          | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "$key moves the $segment by its page amount"                                   |
| `Home`, `End`                              | Set the segment to its smallest or largest number                                                             | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "Home and End set the segment to its smallest and largest number"              |
| `ArrowLeft`, `ArrowRight`                  | Move to the previous or next segment                                                                          | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "ArrowRight and ArrowLeft move between the editable segments"                  |
| `ArrowLeft`, `ArrowRight` in right to left | Swapped: `ArrowLeft` moves to the next segment                                                                | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "swaps ArrowLeft and ArrowRight for the ar-EG locale"                          |
| `Backspace`                                | Deletes the last digit; on an empty segment, moves to the previous one                                        | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "Backspace on an empty segment moves to the previous one"                      |
| `Delete`                                   | Clears the segment                                                                                            | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "Delete clears the segment"                                                    |
| `Tab`                                      | Moves to the next segment, then out of the field: every segment is a tab stop                                 | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "makes every editable segment a tab stop"                                      |
| `Enter`, `Escape`                          | Not captured: Enter submits the form as in any text input, Escape is left to a dialog around the field        | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "does not capture %s"                                                          |
| `Control`, `Meta`, `Alt` with a key        | Untouched: copy, undo, select all and the browser's shortcuts work                                            | Segment | `../behavior-tests/src/date-field/DateField.test.tsx` "leaves $name with an arrow key untouched"                                     |

## Accessibility

| Part    | Sets                                                                                                                                                   | So that                                                                                            |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Root    | `role="group"`, `aria-labelledby` the Field label and a visually hidden text of the full date                                                          | tabbing in reads the name and the whole value once, "Due date, Thursday, November 12, 2026"        |
| Segment | `role="spinbutton"`, `aria-label` the segment's name, `aria-valuemin`, `aria-valuemax`, `aria-valuenow` when filled, `aria-valuetext` "Empty" when not | each part is read as "month, Due date, 11", and an empty one says so                               |
| Segment | `aria-invalid` and `aria-errormessage` when the value is invalid, `aria-describedby` the description on the first segment                              | the error is on the element that has focus, not on the group (where `aria-invalid` is not allowed) |
| Segment | a visible `placeholder` (mm, dd, yyyy) and the `bday-*` autocomplete tokens with `autoComplete="bday"`                                                 | an empty segment shows what goes there, and the browser can fill a birthday (WCAG 1.3.5)           |
| Input   | nothing: no role                                                                                                                                       | it only lays out the segments; literals inside it are `aria-hidden`                                |
| Clear   | `aria-label` "Clear" (from `labels`), `tabindex="-1"`                                                                                                  | the button is named and adds no tab stop; Backspace clears from the keyboard                       |

- `locale` defaults to `'en-US'`, not the browser's, so the server render and the client agree. It sets the order of the segments, the separators, the placeholders, the digits (`ar-EG` shows and accepts Arabic-Indic digits) and the segment names. An RTL locale swaps the arrow keys; set `dir` on the Root (or use DirectionProvider) to lay the segments out right to left. Pass `today` when the first ArrowUp on an empty segment must not depend on the clock.
- Forms: the Root renders one visually hidden native `input type="date"` that carries `name`, `required`, `min`, `max` and `step`, so the form submits one canonical value and the browser's own validity applies (Field.Error with `match="rangeUnderflow"` shows the message for a date before `min`). The segments have no name and never submit. While the date is partial, the hidden input carries a custom validity message ("Please fill in every part of the value."), so a required or partial field blocks the submit.
- Field: inside Field.Root the field takes the Field's name and label, is touched when focus leaves the whole group (not between segments), and is dirty and filled once a date is complete. Clicking Field.Label focuses the first segment.
- Target size and zoom: the examples make each segment 32 CSS px high and at least two characters plus padding wide, above the 24 by 24 of WCAG 2.5.8, at a 16 px font, below which iOS Safari zooms the page on focus. Keep both in your own styles.
- Every state has a cue that is not only a colour: the focused segment is filled and ringed, an empty one shows its dimmed placeholder (the segment's data-placeholder attribute), and an invalid field (`data-invalid` on the Root, aria-invalid on the segments) has a dashed border and a dashed line under each segment.

## Focus order

1. Each editable segment is a tab stop, in the locale's order; literals are never focused. Nothing takes focus on mount.
2. Typing a full segment moves focus to the next one unless `autoAdvance` is `false`; `ArrowLeft` and `ArrowRight` move between segments, swapped in right to left.
3. `Backspace` on an empty segment moves to the previous one.
4. Clear is out of the tab order. After the last segment, `Tab` leaves the field.

## Or something else

| Component                        | Pick it when                                                                                               |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| [Input](input)                   | segmenting is not needed: a native `type="date"` gives the browser's own picker and format                 |
| [Calendar](calendar)             | the date is easier to choose on a month grid than to type; a DatePicker that pairs the two is a later step |
| [DateTimeField](date-time-field) | the value is a date and a time                                                                             |
| [TimeField](time-field)          | the value is a time of day                                                                                 |

## Examples

| Example            | How                                                                                                                                                                                           |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`             | A labelled field in `en-US`: the Input's children are a function of the segments, and Clear empties the field.                                                                                |
| `birthday`         | `autoComplete="bday"` puts the `bday-*` tokens on the segments, so the browser can fill a saved birthday.                                                                                     |
| `limits`           | `min` and `max` in a Field that validates on change: a date outside them shows the Field.Error of `match="rangeUnderflow"` or `match="rangeOverflow"`, and the rule is the Field.Description. |
| `locale`           | `de-DE` (day, month, year with dots) next to `ar-EG` in right to left with Arabic-Indic digits.                                                                                               |
| `form`             | Inside Field and Form with `required`: an empty or partial date blocks the submit with its message, and a full one submits as `due=2026-11-12`.                                               |
| `auto-advance-off` | `autoAdvance={false}`: a full segment keeps focus until `Tab` or `ArrowRight`, and the text next to the field says so.                                                                        |

## Animation

DateField has no open or close state to animate; style `data-focused`, `data-invalid` and `data-incomplete` on the Root, and the focused segment, directly.
