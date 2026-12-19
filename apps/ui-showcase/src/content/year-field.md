# YearField

## Intro

A year typed in one segment, a real input with the spinbutton role. The value is a four digit year string such as `'2026'`, the form an `input type="number"` submits. `onValueChange` is called with the year once four digits are typed, or on blur for fewer (`999` commits as `'0999'`, and `26` as `'0026'`: no century is guessed), and with `null` when it is cleared.

It is the [DateField](date-field) with only the year: the same parts (`Input`, `Segment`, `Clear`), stepping, paste and `labels`. `min` and `max` mark a year outside them invalid without blocking the typing, and `isYearUnavailable` does the same for single years. `autoComplete="bday"` or `"cc-exp"` puts `bday-year` or `cc-exp-year` on the segment.

## Pattern

Spin button (APG), one real input

## Keyboard

| Keys                   | Does                                                         | Part    | Test                                                                                                  |
| ---------------------- | ------------------------------------------------------------ | ------- | ----------------------------------------------------------------------------------------------------- |
| Digits                 | Types the year; four digits commit it                        | Segment | `../behavior-tests/src/year-field/YearField.test.tsx` "types 2026 into"                               |
| `ArrowUp`, `ArrowDown` | Step the year by one                                         | Segment | `../behavior-tests/src/year-field/YearField.test.tsx` "steps the year with ArrowUp and ArrowDown"     |
| `Tab`                  | Leaves the field and commits fewer than four digits as typed | Segment | `../behavior-tests/src/year-field/YearField.test.tsx` "commits 999 on blur as '0999'"                 |
| `Control+V`, `Meta+V`  | Paste a year                                                 | Segment | `../behavior-tests/src/year-field/YearField.test.tsx` "fills the segment from 2026 with reason paste" |

## Accessibility

| Part    | Sets                                                                                       | So that                                           |
| ------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| Root    | `role="group"` named by the Field label; `data-invalid`                                    | the field is announced once, "Birth year, group"  |
| Segment | `input` with `role="spinbutton"` named by the year field, `aria-valuetext`, `aria-invalid` | the year is read with whether it is valid         |
| Segment | `autocomplete` `bday-year` or `cc-exp-year`                                                | the browser fills a saved birthday or card expiry |

- Forms: the Root renders a visually hidden `input type="number"` with `step="1"`, `min`, `max` and `name`, so the form submits `1990` once; a year after `max` fails the native range overflow check.
- Target size: the example makes the segment 24 by 32 CSS px or more at 16 px.

## Focus order

1. The year segment. Nothing takes focus on mount.
2. Clear is out of the tab order. `Tab` leaves the field.

## Or something else

| Component                   | Pick it when                                        |
| --------------------------- | --------------------------------------------------- |
| [YearPicker](year-picker)   | a page of years in a popup helps next to the typing |
| [NumberField](number-field) | the number is a count or an amount, not a year      |
| [MonthField](month-field)   | the month matters too                               |

## Examples

| Example  | How                                                                                                                                                               |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`   | A birth year in a Field with `max` and `autoComplete="bday"`; a year after 2026 is invalid.                                                                       |
| `limits` | `min` and `max` in a Field that validates on change: a year outside them shows the Field.Error with the browser's message, and the rule is the Field.Description. |

## Animation

YearField has no open or close state to animate; style `data-focused` and `data-invalid` on the Root directly.
