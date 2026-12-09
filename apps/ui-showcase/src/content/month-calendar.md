# MonthCalendar

## Intro

A grid of the twelve months of a year for choosing a month, or several with `multiple`. Values are HTML month strings (`'2026-11'`, a list of them with `multiple`), the same form an `input type="month"` submits, so they compare with `===` and need no day that nobody chose. The month cell holds focus: the arrow keys move it, Enter, Space or a click selects. Previous and Next show the year before or after.

The caption can hold a `ViewTrigger`: a press shows a `YearGrid` of twelve years, a press on a year shows its months again, and the value stays a month throughout. `views` limits the views (`['month']` has no year view), `view` and `onViewChange` control it. `min` and `max` take a month or a year (`'2020'` is January 2020 to December 2020), `isMonthDisabled` disables months and `isMonthUnavailable` lets a month take focus without being chosen. For a first and a last month, use [MonthRangeCalendar](month-range-calendar).

## Pattern

Grid (APG date picker grid) of months, the gridcell as the focus holder; no column headers

## Keyboard

| Keys                      | Does                                                                                     | Part        | Test                                                                                                                                                |
| ------------------------- | ---------------------------------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ArrowLeft`, `ArrowRight` | Moves focus a month; past December or January it shows the next or previous year         | Cell        | `../behavior-tests/src/month-calendar/MonthCalendar.test.tsx` "moves a month with ArrowRight and ArrowLeft"                                         |
| `ArrowUp`, `ArrowDown`    | Moves focus a row of months (`columns`, four by default)                                 | Cell        | `../behavior-tests/src/month-calendar/MonthCalendar.test.tsx` "months with ArrowDown and ArrowUp"                                                   |
| `Home`, `End`             | Moves focus to the first or last month of the row; with `Control`, of the shown years    | Cell        | `../behavior-tests/src/month-calendar/MonthCalendar.test.tsx` "goes to the first and last month of the row with Home and End"                       |
| `PageUp`, `PageDown`      | Moves a year, keeping the month; with `Shift`, ten years                                 | Cell        | `../behavior-tests/src/month-calendar/MonthCalendar.test.tsx` "moves 120 months with Shift+PageDown"                                                |
| Letters                   | Focuses the next month whose name starts with the letters typed in one burst             | Cell        | `../behavior-tests/src/month-calendar/MonthCalendar.test.tsx` "focuses May with m, a, y in one burst, and cycles March then May with m alone"       |
| `Enter`, `Space`          | Selects the focused month; with `multiple`, toggles it; an unavailable one is not chosen | Cell        | `../behavior-tests/src/month-calendar/MonthCalendar.test.tsx` "does nothing with Enter on an unavailable month"                                     |
| `Enter`, `Space`          | On the caption button: shows the years, then the months again                            | ViewTrigger | `../behavior-tests/src/month-calendar/MonthCalendar.test.tsx` "names the trigger "{page}, choose month" in the year view and returns to the months" |
| `Enter`, `Space`          | On a year: shows its months with focus on the same month                                 | Year        | `../behavior-tests/src/month-calendar/MonthCalendar.test.tsx` "shows the months of a pressed year with focus on its November"                       |

## Accessibility

| Part        | Sets                                                                                                                       | So that                                                                  |
| ----------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Root        | `role="group"`, named by `aria-label` or `Field.Label`; `data-view`                                                        | the calendar is one named control                                        |
| Heading     | the year (or the page, "2020 – 2031", in the year view); `aria-live="polite"` and `aria-atomic` on the first one           | a new year is announced when the buttons or the keys change it           |
| MonthGrid   | a `table` with `role="grid"` labelled by its Heading, `aria-multiselectable` with `multiple`; no header row                | the grid is read by its year; there are no weekdays to head columns with |
| Cell        | `role="gridcell"`, roving `tabindex`, `aria-selected`, `aria-disabled`, `aria-current="date"`, `aria-label` the full month | it is read "November 2026, current month, selected"                      |
| Month       | the short standalone month name as text, no role                                                                           | the cell's name already holds the full month and year                    |
| ViewTrigger | a button named "2026, choose year" or "2020 – 2031, choose month"; `data-view`                                             | the button says what the caption is and what a press shows               |
| PrevButton  | "Previous year" and "Next year" (in the year view, "Previous years"), `aria-disabled` at the bound, never `disabled`       | the buttons keep focus at `min` or `max` and say they do nothing         |

- Forms: the Root renders a visually hidden `input type="month"` with `name`, `min` and `max`, so the form submits `2026-11` (one entry per month with `multiple`).
- Target size: the examples make each month cell 64 by 40 CSS px and the buttons 32 by 32, above the 24 by 24 of WCAG 2.5.8.
- Every state has a cue that is not only a colour: `data-selected` is filled, `data-current` has a bar, `data-unavailable` is struck through, `data-disabled` is faded, and a year that holds the value has a dot (`data-has-selection`).
- `locale` names the months (`ar-EG` writes Arabic-Indic digits, an RTL locale swaps the arrow keys); `today` is read after mount unless you pass it.

## Focus order

1. `PrevButton`, the `ViewTrigger` and `NextButton`, in the order you render them.
2. The grid is one tab stop: the month that last had focus, else the selected month, else this month, else the first enabled month. Nothing takes focus on mount.
3. A press on the `ViewTrigger` keeps focus on it and renames it; a press on a year moves focus to its month.
4. `Tab` leaves the grid.

## Or something else

| Component                                  | Pick it when                                           |
| ------------------------------------------ | ------------------------------------------------------ |
| [MonthRangeCalendar](month-range-calendar) | the choice is a first and a last month                 |
| [MonthPicker](month-picker)                | the month is typed in a field with the grid in a popup |
| [YearCalendar](year-calendar)              | only the year matters                                  |
| [Calendar](calendar)                       | the value is a day                                     |

## Examples

| Example    | How                                                                                                                                     |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`     | A labelled month in a Field with `min` and `max`; the caption holds the Heading and the ViewTrigger, which shows the YearGrid.          |
| `multiple` | `multiple` toggles months and reports them in ascending order; `maxSelected` stops at four.                                             |
| `limits`   | `min` and `max` disable the months outside November 2026 to October 2027; `isMonthUnavailable` keeps July and August from being chosen. |

## Animation

MonthCalendar has no open or close state to animate; style `data-view` on the Root and the state attributes on the Cell or the Month directly.
