# Calendar

## Intro

A month grid for choosing one date, or several with `multiple`. Values are ISO 8601 strings (`'2026-11-12'`, a list of them with `multiple`), so they compare with `===`, submit as they are and convert to `Temporal.PlainDate` or a JavaScript date with `new Date(value)` in one line. The day cell holds focus: the arrow keys move it, Enter, Space or a click selects. For a start and an end date, use [RangeCalendar](range-calendar).

A `ViewTrigger` in the caption adds the month and year views: a press shows the twelve months of the year (a `MonthGrid`), the next press a page of twelve years (a `YearGrid`), the next the days again. A press on a year shows its months and keeps the month number; a press on a month shows its days and focuses the same day number. The views only navigate: the value stays a date and `onValueChange` is not called. `views` limits them (`['day', 'year']` goes from the days to the years in one press), `view`, `defaultView` and `onViewChange` control them. To pick the month and the year from two lists instead, `getMonthOptions` and `getYearOptions` give the options for a native `select` or a [Select](select) that sets `visibleMonth`.

## Pattern

Grid (APG date picker grid), the gridcell as the focus holder

## Keyboard

| Keys                                       | Does                                                                                                        | Part       | Test                                                                                                                                 |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `ArrowLeft`, `ArrowRight`                  | Moves focus a day, without selecting; past the first or last day it shows the next month                    | Cell       | `../behavior-tests/src/calendar/Calendar.test.tsx` "C-KBD-1: $name moves focus from Wednesday 2026-11-11 to $to"                     |
| `ArrowUp`, `ArrowDown`                     | Moves focus a week                                                                                          | Cell       | `../behavior-tests/src/calendar/Calendar.test.tsx` "C-KBD-1: $name moves focus from Wednesday 2026-11-11 to $to"                     |
| `Home`, `End`                              | Moves focus to the first or last day of the locale's week (or of `firstDayOfWeek`)                          | Cell       | `../behavior-tests/src/calendar/Calendar.test.tsx` "C-KBD-1: $name moves focus from Wednesday 2026-11-11 to $to"                     |
| `PageUp`, `PageDown`                       | Moves a month, keeping the day number or the last day of a shorter month; with `Shift`, a year              | Cell       | `../behavior-tests/src/calendar/Calendar.test.tsx` "C-KBD-1: $name changes the visible month and focuses $to"                        |
| `Enter`, `Space`                           | Selects the focused day; with `multiple`, toggles it; an unavailable day is not chosen                      | Cell       | `../behavior-tests/src/calendar/Calendar.test.tsx` "C-KBD-1: reports a keyboard reason when $key presses the focused cell"           |
| `ArrowLeft`, `ArrowRight` in right to left | Swapped: `ArrowLeft` moves to the next day; `Home` and `End` stay on the locale's week                      | Cell       | `../behavior-tests/src/calendar/Calendar.test.tsx` "C-KBD-2: swaps ArrowLeft and ArrowRight in right to left with $name"             |
| Arrows at `min` or `max`                   | Stay inside the bounds and skip disabled days; unavailable days still take focus                            | Cell       | `../behavior-tests/src/calendar/Calendar.test.tsx` "C-KBD-3: keeps keyboard targets inside min and max"                              |
| `Tab`                                      | Enters on the day that last had focus, else the selected day, else today, else the first enabled day        | Grid       | `../behavior-tests/src/calendar/Calendar.test.tsx` "C-KBD-8: leaves the grid with Tab and comes back to the day that last had focus" |
| `Enter`, `Space` on Previous or Next       | Shows the previous or next month (`reason: 'keyboard'`); at a bound the button keeps focus and does nothing | PrevButton | `../behavior-tests/src/calendar/Calendar.test.tsx` "reports a keyboard reason when NextButton is pressed with Enter"                 |
| `Enter`, `Space` on the caption button     | Shows the months, then the years, then the days again; focus stays on the button, which is renamed            | ViewTrigger | `../behavior-tests/src/calendar-views/CalendarViews.test.tsx` "starts in the day view, and the ViewTrigger named"                    |
| `Enter`, `Space` on a month or a year      | Shows its days or its months, without changing the value                                                    | Cell       | `../behavior-tests/src/calendar-views/CalendarViews.test.tsx` "sets visibleMonth with a month press (pointer) and shows its days, the value unchanged" |
| Letters, digits in the month or year view  | Focus a month by its name or a year by its digits                                                           | Cell       | `../behavior-tests/src/calendar-views/CalendarViews.test.tsx` "focuses a month by its name in the month view"                        |

## Accessibility

| Part                   | Sets                                                                                                                      | So that                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Root                   | `role="group"`, named by `aria-label` or `Field.Label`                                                                    | the calendar is one named control; no `aria-invalid` on the group, the Field error says what is wrong |
| Heading                | `h2`, `aria-live="polite"` and `aria-atomic` on the first one                                                             | a new month is announced when the buttons or the keys change it, and not on the first render          |
| Grid                   | `role="grid"`, `aria-labelledby` its Heading (`aria-label` with the month as the fallback), `aria-multiselectable`        | each month is read by its name, and whether several days can be chosen                                |
| HeaderCell             | `scope="col"`, the short name as text and the long name as `aria-label` and `abbr`                                        | the weekday column is read as "Monday", not "Mo"                                                      |
| Cell                   | `role="gridcell"`, roving `tabindex`, `aria-selected`, `aria-disabled`, `aria-current="date"`, `aria-label` the full date | the focused element carries the state, and is read "Thursday, November 12, 2026, selected"            |
| Day                    | nothing: no role and no tab stop                                                                                          | the number inside the cell only styles; the cell's name already contains it                           |
| PrevButton            | `aria-label` ("Previous month", "Next month" from `labels`), `aria-disabled` at the bound, never `disabled`               | the buttons keep focus at `min` or `max` and say they do nothing                                      |
| NextButton            | `aria-label` ("Previous month", "Next month" from `labels`), `aria-disabled` at the bound, never `disabled`               | the buttons keep focus at `min` or `max` and say they do nothing                                      |
| ViewTrigger            | a button named by the caption and the next view, "November 2026, choose month"; `data-view`                                 | the button says what a press shows                                                                    |
| MonthGrid              | `role="grid"` named by the year, the visible month `aria-selected`, `data-has-selection` on a month that holds a selected date | the month view is a grid of its own and shows where the value is                               |

- `locale` defaults to `'en-US'`, not the browser's, so the server render and the client agree. It sets the month and weekday names, the digits (`ar-EG` renders `١٢`), the first day of the week and the weekend; `firstDayOfWeek` overrides the first day. An RTL locale swaps the arrow keys; set `dir` on the Root (or use DirectionProvider) to lay the grid out right to left.
- `today` is read from the clock after mount unless you pass it, so a server render has no `data-today` until then. Pass `today` from the server (every example pins `today="2026-11-07"`) to render it all; `timeZone` decides what today is when it is read.
- Target size: the examples make each day cell and the Previous and Next buttons 32 by 32 CSS px or more (the cell is 36), above the 24 by 24 of WCAG 2.5.8. Keep that size in your own styles.
- Every state has a cue that is not only a colour: `[data-selected]` is filled, `[data-today]` has a bar under the number, `[data-unavailable]` is struck through, `[data-outside-month]` is smaller, and focus (`:focus-visible` or `[data-highlighted]`) has its own ring.

## Focus order

1. `PrevButton`, then `NextButton`, in the order you render them.
2. The grid is one tab stop: the day that last had focus when it is still visible, else the selected day, else today, else the first enabled day. Nothing takes focus on mount.
3. Arrow keys, `Home`, `End`, `PageUp` and `PageDown` move focus inside the grid, skip disabled days and change the visible month when they leave it. Keys are handled only on a cell; there are no document-level listeners.
4. `Tab` leaves the grid.

## Or something else

| Component                       | Pick it when                                                      |
| ------------------------------- | ----------------------------------------------------------------- |
| [RangeCalendar](range-calendar) | the choice is a start and an end date                             |
| [Input](input)                  | people know the date and typing it is faster (`type="date"`)      |
| [Select](select)                | the choice is among a few dates, such as the next available slots |

## Examples

| Example            | How                                                                                                                                                                                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`             | One month in `en-US` with `defaultValue`; Previous, the Heading and Next above the grid, and the Day inside each Cell.                                                                                                                                  |
| `limits`           | `min` and `max` disable the days outside November 3 to December 18 and the Previous and Next buttons at the bounds; `isDateUnavailable` books the weekends, which take focus but cannot be chosen. The rule is in text, linked with `aria-describedby`. |
| `multiple`         | `multiple` toggles days and reports them in ascending order; `maxSelected` stops at five.                                                                                                                                                               |
| `two-months`       | `visibleMonths={2}` with a Heading and a Grid per `offset`; Previous and Next move both months, and a date the other month shows is a hidden, empty cell.                                                                                               |
| `form`             | Inside Field and Form: `required` blocks the submit until a day is chosen, and the date submits as `arrival=2026-11-12` from a hidden `input type="date"`.                                                                                              |
| `locale`           | `ar-EG` in right to left (Arabic-Indic digits, weeks from Saturday, the arrow keys swapped), with a switcher to `de-DE` and `en-US` and `firstDayOfWeek` to start on Monday.                                                                            |
| `controlled-month` | `visibleMonth` and `onVisibleMonthChange` keep the month in state; buttons outside set it, and the readout shows the last `details.reason` (`pointer`, `keyboard` or `none`).                                                                           |
| `views`            | A `ViewTrigger` beside the Heading with a `MonthGrid` and a `YearGrid`: a press shows the months, then the years; a year or a month press narrows back to the days, and the readout shows the view and the unchanged date. |
| `month-select`     | A native `select` of months from `getMonthOptions` and a Select of years from `getYearOptions` set a controlled `visibleMonth`; Previous and Next update both.                                                                    |

## Animation

Calendar has no open or close state to animate; style `data-view` on the Root and the state attributes on the Cell or the Day directly.
