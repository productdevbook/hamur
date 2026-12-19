# YearCalendar

## Intro

A page of twelve years for choosing a year, or several with `multiple`. Values are four digit year strings (`'2026'`), which an `input type="number"` submits as they are. The year cell holds focus: the arrow keys move it, Enter, Space or a click selects; Previous and Next show the twelve years before or after, and the keys page on their own past the first or last year.

The page opens on the twelve years around today (`2020 – 2031` for 2026), moved so that it ends at `max` or starts at `min` when one is near. `yearsPerPage` and `columns` change the page's shape. `isYearDisabled` disables years and `isYearUnavailable` lets a year take focus without being chosen. Typing the digits of a year focuses it. For a first and a last year, use [YearRangeCalendar](year-range-calendar).

## Pattern

Grid (APG date picker grid) of years, the gridcell as the focus holder; no column headers

## Keyboard

| Keys                      | Does                                                                          | Part | Test                                                                                                                               |
| ------------------------- | ----------------------------------------------------------------------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `ArrowLeft`, `ArrowRight` | Moves focus a year; past the page it shows the next or previous page          | Cell | `../behavior-tests/src/year-calendar/YearCalendar.test.tsx` "pages to 2032 – 2043 with ArrowRight on 2031"                         |
| `ArrowUp`, `ArrowDown`    | Moves focus a row of years (`columns`, four by default)                       | Cell | `../behavior-tests/src/year-calendar/YearCalendar.test.tsx` "moves four years with ArrowDown and ArrowUp"                          |
| `Home`, `End`             | Moves focus to the first or last year of the row; with `Control`, of the page | Cell | `../behavior-tests/src/year-calendar/YearCalendar.test.tsx` "goes to the edges of the row with Home and End"                       |
| `PageUp`, `PageDown`      | Moves a page of years; with `Shift`, ten pages                                | Cell | `../behavior-tests/src/year-calendar/YearCalendar.test.tsx` "moves twelve years with PageDown"                                     |
| Digits                    | Focuses the year whose digits are typed in one burst                          | Cell | `../behavior-tests/src/year-calendar/YearCalendar.test.tsx` "focuses 2015 with 2, 0, 1, 5 and pages to it"                         |
| `Enter`, `Space`          | Selects the focused year; with `multiple`, toggles it                         | Cell | `../behavior-tests/src/year-calendar/YearCalendar.test.tsx` "lets a year isYearUnavailable rejects hold focus but not be selected" |

## Accessibility

| Part       | Sets                                                                                                                 | So that                                                          |
| ---------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Root       | `role="group"`, named by `aria-label` or `Field.Label`; `data-view="year"`                                           | the calendar is one named control                                |
| Heading    | the page, "2020 – 2031"; `aria-live="polite"` and `aria-atomic`                                                      | a new page is announced when the buttons or the keys change it   |
| YearGrid   | `role="grid"` labelled by its Heading; no header row                                                                 | the grid is read by its page                                     |
| Cell       | `role="gridcell"`, roving `tabindex`, `aria-selected`, `aria-disabled`, `aria-current="date"`, `aria-label` the year | it is read "2026, current year, selected"                        |
| Year       | the year as text in the locale's digits, no role                                                                     | the number only styles; the cell carries the name                |
| PrevButton | "Previous years" and "Next years", `aria-disabled` at the bound, never `disabled`                                    | the buttons keep focus at `min` or `max` and say they do nothing |

- Forms: the Root renders a visually hidden `input type="number"` with `step`, `min`, `max` and `name`, so the form submits `2026` (one entry per year with `multiple`).
- Target size: the examples make each year cell 64 by 40 CSS px and the buttons 32 by 32.
- Every state has a cue that is not only a colour, as in [MonthCalendar](month-calendar).
- Years are Gregorian in every locale: `th-TH` names 2025, not its Buddhist year.

## Focus order

1. `PrevButton` and `NextButton`, in the order you render them.
2. The grid is one tab stop: the year that last had focus, else the selected year, else this year, else the first enabled year. Nothing takes focus on mount.
3. `Tab` leaves the grid.

## Or something else

| Component                                | Pick it when                                           |
| ---------------------------------------- | ------------------------------------------------------ |
| [YearRangeCalendar](year-range-calendar) | the choice is a first and a last year                  |
| [YearPicker](year-picker)                | the year is typed in a field with the grid in a popup  |
| [YearField](year-field)                  | typing four digits is faster than looking for the year |
| [MonthCalendar](month-calendar)          | the month matters too                                  |

## Examples

| Example    | How                                                                                         |
| ---------- | ------------------------------------------------------------------------------------------- |
| `hero`     | A labelled year in a Field with `max`: the page ends at 2026, and Next stops there.         |
| `multiple` | `multiple` toggles years and reports them in ascending order; `maxSelected` stops at three. |

## Animation

YearCalendar has no open or close state to animate; style the state attributes on the Cell or the Year directly.
