# MonthField

## Intro

A month and a year typed in two segments, in the locale's order, each one a real input with the spinbutton role. The value is an HTML month string such as `'2026-11'`, the form an `input type="month"` submits, so it compares with `===` and holds no day. `onValueChange` is called only with a complete month or `null`; `onIncompleteChange` reports the numbers typed so far.

It is the [DateField](date-field) with the day left out: the same parts (`Input`, `Segment`, `Clear`), typing, stepping, paste and `labels`. Typing a month moves on once no other digit can follow (2 to 9 at once, 1 waits for 10 to 12), and a letter picks a month by its name. Paste takes `11/2026`, `2026-11` or `Nov 2026`. `min` and `max` mark a month outside them invalid without blocking the typing, and `isMonthUnavailable` does the same for single months. `autoComplete="cc-exp"` or `"bday"` puts the browser's month and year tokens on the segments.

## Pattern

Group of spin buttons (APG date picker spin button example), one real input per segment

## Keyboard

| Keys                   | Does                                                             | Part    | Test                                                                                                                              |
| ---------------------- | ---------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Digits                 | Types into the segment and moves on when it is full              | Segment | `../behavior-tests/src/month-field/MonthField.test.tsx` "types 11 and 2026 into '2026-11' with reason type"                       |
| Letters                | In the month, pick a month by its name                           | Segment | `../behavior-tests/src/month-field/MonthField.test.tsx` "reads n as November in en-US"                                            |
| `ArrowUp`, `ArrowDown` | Step the segment by one and wrap, without carrying into the year | Segment | `../behavior-tests/src/month-field/MonthField.test.tsx` "steps the month with ArrowUp and ArrowDown, wrapping inside the segment" |
| `Control+V`, `Meta+V`  | Paste a whole month into either segment                          | Segment | `../behavior-tests/src/month-field/MonthField.test.tsx` "fills both segments from 11/2026 with reason paste"                      |
| `Backspace`, `Delete`  | Empty the segment; a complete month becomes `null`               | Segment | `../behavior-tests/src/month-field/MonthField.test.tsx` "reports the parts with onIncompleteChange while the year is empty"       |

The other keys of the segments (`PageUp`, `PageDown`, `Home`, `End`, `ArrowLeft`, `ArrowRight`) are the [DateField](date-field)'s.

## Accessibility

| Part    | Sets                                                                                                  | So that                                                  |
| ------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Root    | `role="group"` named by the Field label; `data-invalid`, `data-incomplete`                            | the field is announced once, "Expiry date, group"        |
| Segment | `input` with `role="spinbutton"` named by its field (month or year), `aria-valuetext`, `aria-invalid` | each part is read with its value and whether it is valid |
| Segment | `autocomplete` `cc-exp-month` and `cc-exp-year`, or `bday-month` and `bday-year`                      | the browser fills a saved card expiry or birthday        |
| Input   | the literal between the segments is an `aria-hidden` span                                             | the slash is not read                                    |

- Forms: the Root renders a visually hidden `input type="month"` with `name`, `min` and `max`, so the form submits `2026-11` once and never the segments.
- Target size: the examples make each segment 24 by 32 CSS px or more at 16 px, which also stops iOS from zooming in.

## Focus order

1. The month and the year segment, in the locale's order (`ja-JP` puts the year first). Nothing takes focus on mount.
2. A full month moves focus to the year unless `autoAdvance` is `false`.
3. Clear is out of the tab order. After the last segment, `Tab` leaves the field.

## Or something else

| Component                   | Pick it when                                                                          |
| --------------------------- | ------------------------------------------------------------------------------------- |
| [MonthPicker](month-picker) | a grid of months in a popup helps next to the typing                                  |
| [MaskedInput](masked-input) | the month must be one text input in a fixed `MM/YY` pattern, as a card form prints it |
| [YearField](year-field)     | only the year matters                                                                 |
| [DateField](date-field)     | the day matters too                                                                   |

## Examples

| Example | How                                                                                                                                              |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `hero`  | A card expiry in a Field with `min` and `autoComplete="cc-exp"`: the Input's children are a function of the segments, and Clear empties it.      |
| `form`  | Inside Field and Form with `required`: an empty or partial month blocks the submit with its message, and a full one submits as `expiry=2029-11`. |

## Animation

MonthField has no open or close state to animate; style `data-focused`, `data-invalid` and `data-incomplete` on the Root, and the focused segment, directly.
