# MonthRangeCalendar

## Intro

A grid of months for choosing a first and a last month, such as a lease or a reporting period. The value is `{ start, end }` with HTML month strings (`'2026-03'`), or `null`. The first press sets the start and the pointer or the arrow keys preview the range; the second press commits it, ordered when the end is earlier. `onValueChange` is called only with a committed range. Escape cancels a pending start.

It has the [MonthCalendar](month-calendar) parts, the `ViewTrigger` and the `YearGrid` among them: a pending start is kept through the year view and back. `min`, `max`, `isMonthDisabled` and `isMonthUnavailable` work as there; a press on an unavailable month cannot start a range.

## Pattern

Grid (APG date picker grid) of months with a range selection, the gridcell as the focus holder

## Keyboard

| Keys                                              | Does                                                                    | Part        | Test                                                                                                                                           |
| ------------------------------------------------- | ----------------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space`                                  | Sets the start, then commits the range, ordered when the end is earlier | Cell        | `../behavior-tests/src/neutral/calendarUnitSuite.tsx` "commits once on the second press, ordered when the end is earlier"                      |
| `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown` | Moves focus and, with a pending start, the preview                      | Cell        | `../behavior-tests/src/neutral/calendarUnitSuite.tsx` "previews with the arrow keys"                                                           |
| `Escape`                                          | Cancels a pending start; without one it is not consumed                 | Cell        | `../behavior-tests/src/neutral/calendarUnitSuite.tsx` "cancels the anchor with Escape, which is consumed"                                      |
| `Enter`, `Space`                                  | On the caption button: shows the years, keeping a pending start         | ViewTrigger | `../behavior-tests/src/month-range-calendar/MonthRangeCalendar.test.tsx` "keeps the anchor through the year view and back and commits nothing" |
| `Home`, `End`, `PageUp`, `PageDown`               | Move as in [MonthCalendar](month-calendar)                              | Cell        | `../behavior-tests/src/month-calendar/MonthCalendar.test.tsx` "goes to the first and last month of the row with Home and End"                  |

## Accessibility

| Part      | Sets                                                                  | So that                                                         |
| --------- | --------------------------------------------------------------------- | --------------------------------------------------------------- |
| Root      | `role="group"` named by `aria-label` or `Field.Label`; `data-range`   | the calendar is one named control                               |
| MonthGrid | `role="grid"` labelled by its Heading, `aria-multiselectable`         | the months of a range are read as selected                      |
| Cell      | `aria-selected` on every month of the committed range                 | each month says whether it is in the range                      |
| Cell      | `data-range-start`, `data-range-end`, `data-in-range`, `data-preview` | the range and its preview can be styled with more than a colour |

- A status region says the pending start ("From March 2026, choose the end month") and the committed range, so the first press is confirmed.
- Forms: two visually hidden `input type="month"`, `name-start` and `name-end`, submit both ends once; `required` blocks the submit until a range is committed.
- The rest (target size, `locale`, `today`, the buttons at the bounds) is as in [MonthCalendar](month-calendar).

## Focus order

1. `PrevButton`, the `ViewTrigger` and `NextButton`, in the order you render them.
2. The grid is one tab stop: the start of the range, else this month, else the first enabled month.
3. The arrow keys move focus and the preview; Escape cancels the pending start and keeps focus.
4. `Tab` leaves the grid; a pending start stays until it is committed or cancelled.

## Or something else

| Component                                | Pick it when                                             |
| ---------------------------------------- | -------------------------------------------------------- |
| [MonthCalendar](month-calendar)          | the value is one month or a list of months               |
| [MonthRangePicker](month-range-picker)   | both months are typed in fields with the grid in a popup |
| [YearRangeCalendar](year-range-calendar) | the range is of years                                    |
| [RangeCalendar](range-calendar)          | the range is of days                                     |

## Examples

| Example  | How                                                                                                                                                                                                   |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`   | A lease from March to June 2026 in `defaultValue`: two presses commit a new range, the pointer and the arrow keys preview it, Escape cancels.                                                         |
| `limits` | `min` and `max` disable the months outside November 2026 to October 2027 and the year buttons at the bounds; `isMonthUnavailable` closes December, which takes focus but cannot start or end a range. |

## Animation

MonthRangeCalendar has no open or close state to animate; style `data-range-start`, `data-range-end`, `data-in-range` and `data-preview` on the Cell or the Month directly.
