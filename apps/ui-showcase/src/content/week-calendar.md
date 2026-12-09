# WeekCalendar

## Intro

A month grid for choosing a whole week. Each body row is one week and the thing chosen: a press on any day, or on the week number, chooses the row, and the arrow keys move from week to week. The value is the week's first day as an ISO 8601 string (`'2026-11-08'`), so it compares with `===`, submits as it is and converts to `Temporal.PlainDate` or a JavaScript date in one line. Any day given as `value` or `defaultValue` is read as the week that holds it, and `onValueChange` is called with the first day, the reason and the week (its first and last day, its number and its week-year).

Which day starts a week and which week is number 1 is the week rule. `weekRule` is `'locale'` by default, the locale's own rule (`en-US` starts on Sunday and counts the week of January 1 as week 1; `de-DE` follows ISO 8601), or `'iso'`: weeks from Monday, week 1 the one with the year's first Thursday, so January 1, 2027 is in week 53 of 2026. `firstDayOfWeek` and `minimalDays` replace one half of the locale's rule each. `WeekNumber` renders the row's number in the locale's digits; leave it out for a calendar without the column.

`min` and `max` bound a week's first day, as `'2026-11-08'`; a week outside is disabled and the keys pass over it. `isWeekDisabled` disables a week by any rule, `isWeekUnavailable` keeps it focusable but not choosable (a booked week). Inside a Field, the label names the calendar, `required` blocks an empty submit and the form gets the first day under the Field's `name` from a hidden date input; a form reset brings back `defaultValue`. `getWeekOfDate`, `getWeekRule` and `formatWeekString` give the same weeks outside the calendar, such as `'2026-W53'` for a server that takes the HTML week format. For a week chosen from a button that opens the calendar, use [WeekPicker](week-picker).

## Pattern

Grid (APG date picker grid) with the week row as the focus holder and the selected item

## Keyboard

| Keys                                       | Does                                                                                                      | Part       | Test                                                                                                                        |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------- |
| `ArrowUp`, `ArrowDown`                     | Moves focus a week, without choosing; past the first or last row it shows the next month                  | Row        | `../behavior-tests/src/week-calendar/WeekCalendar.test.tsx` "$name moves focus from the row of 2026-11-08 to $to"           |
| `ArrowLeft`, `ArrowRight`                  | Also moves focus a week: the row is the item, so there is no day to move to                               | Row        | `../behavior-tests/src/week-calendar/WeekCalendar.test.tsx` "$name moves focus from the row of 2026-11-08 to $to"           |
| `ArrowLeft`, `ArrowRight` in right to left | Swapped: `ArrowLeft` moves to the next week                                                               | Row        | `../behavior-tests/src/week-calendar/WeekCalendar.test.tsx` "$name moves to $to in right-to-left ar-EG"                     |
| `Home`, `End`                              | Moves focus to the first or last enabled week of the grid                                                 | Row        | `../behavior-tests/src/week-calendar/WeekCalendar.test.tsx` "Home and End focus the first and last enabled row of the grid" |
| `PageUp`, `PageDown`                       | Moves to the week a month earlier or later and shows that month; with `Shift`, a year                     | Row        | `../behavior-tests/src/week-calendar/WeekCalendar.test.tsx` "$name from $from focuses $to in $month"                        |
| `Enter`, `Space`                           | Chooses the focused week; on the selected week, clears it unless `disallowEmptySelection`                 | Row        | `../behavior-tests/src/week-calendar/WeekCalendar.test.tsx` "chooses the focused row with $key and reports the keyboard"    |
| `Enter` on an unavailable week             | Chooses nothing; the week keeps focus                                                                     | Row        | `../behavior-tests/src/week-calendar/WeekCalendar.test.tsx` "chooses nothing with Enter on an unavailable row it can focus" |
| Arrows at `min` or `max`                   | Stay inside the bounds and pass over disabled weeks                                                       | Row        | `../behavior-tests/src/week-calendar/WeekCalendar.test.tsx` "passes over a disabled target in the key’s direction"          |
| `Tab`                                      | Enters on the week that last had focus, else the selected week, else the current week, else the first one | Grid       | `../behavior-tests/src/week-calendar/WeekCalendar.test.tsx` "enters with Tab on the row that last had focus"                |
| `Enter`, `Space` on Previous or Next       | Shows the previous or next month; in the month of a bound the button keeps focus and does nothing         | PrevButton | `../behavior-tests/src/week-calendar/WeekCalendar.test.tsx` "marks Prev aria-disabled in min's month and ignores its press" |

## Accessibility

| Part                 | Sets                                                                                                                         | So that                                                                                      |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Root                 | `role="group"`, named by `aria-label` or `Field.Label`; a polite status region inside it                                     | the calendar is one named control, and a chosen or cleared week is said once                 |
| Heading              | `h2`, `aria-live="polite"` and `aria-atomic`                                                                                 | a new month is announced when the buttons or the keys change it                              |
| Grid                 | `role="grid"`, `aria-labelledby` its Heading (`aria-label` with the month as the fallback), `aria-readonly`, `aria-disabled` | the month is read by its name                                                                |
| WeekNumberHeaderCell | `scope="col"`, `aria-label` "Week number"                                                                                    | the column is read as "Week number" whatever short text it shows                             |
| HeaderCell           | `scope="col"`, the short name as text and the long name as `aria-label` and `abbr`                                           | the weekday column is read as "Monday", not "Mo"                                             |
| Row                  | `role="row"`, roving `tabindex`, `aria-selected`, `aria-disabled`, `aria-label` such as "Week 46, November 8 to 14, 2026"    | the focused row carries the week's name and state: "current week", "selected", "unavailable" |
| WeekNumber           | `role="rowheader"`, `scope="row"`, `aria-label` "Week 46"                                                                    | the number names its row when a screen reader reads by table cell                            |
| Cell                 | `role="gridcell"`, no tab stop and no `aria-selected`; `aria-label` the full date; `aria-current="date"` on today            | the days are read for context while the row is what is chosen                                |
| PrevButton           | `aria-label` "Previous month" from `labels`, `aria-disabled` at a bound, never `disabled`                                    | the button keeps focus at `min` and says it does nothing                                     |
| NextButton           | `aria-label` "Next month" from `labels`, `aria-disabled` at a bound, never `disabled`                                        | the button keeps focus at `max` and says it does nothing                                     |

- `locale` defaults to `'en-US'`, not the browser's, so the server render and the client agree. It sets the month and weekday names, the digits (`ar-EG` numbers weeks `٤٦`) and, with `weekRule` `'locale'`, the week rule. `data-week` stays in ASCII digits for styles and tests.
- `today` is read from the clock after mount unless you pass it; pass it from the server (every example pins `today="2026-11-11"`) so the current week is in the first render.
- Target size: the examples make each day cell and week number 36 by 36 CSS px, above the 24 by 24 of WCAG 2.5.8, and the whole row takes a press.
- Every state has a cue that is not only a colour: `[data-selected]` fills the week and bolds its number, `[data-current]` puts a bar under the week number and `[data-today]` one under the day, an unavailable week is struck through, a disabled one dimmed, and the focused row (`:focus-visible` or `[data-highlighted]`) has its own ring.

## Focus order

1. `PrevButton`, then `NextButton`, in the order you render them.
2. The grid is one tab stop, on a row: the week that last had focus when it is still visible, else the selected week, else the current week, else the first enabled week. Nothing takes focus on mount.
3. The arrow keys, `Home`, `End`, `PageUp` and `PageDown` move focus between rows, pass over disabled weeks and change the visible month when they leave it. The day cells never take focus.
4. `Tab` leaves the grid.

## Or something else

| Component                       | Pick it when                                                    |
| ------------------------------- | --------------------------------------------------------------- |
| [WeekPicker](week-picker)       | the week is shown on a button and the calendar opens in a popup |
| [Calendar](calendar)            | the choice is one date, or several                              |
| [RangeCalendar](range-calendar) | the choice is any span of days, not a whole week                |

## Examples

| Example  | How                                                                                                                                                                                      |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`   | One month in `en-US` with the week number column, inside a Field, the current week chosen by `defaultValue`.                                                                             |
| `iso`    | `weekRule` switched between `'iso'` and `'locale'` in January 2027: the same day is in week 53 of 2026 or week 1 of 2027, read with `getWeekOfDate` and written with `formatWeekString`. |
| `limits` | `min` and `max` disable the weeks outside November 8 to December 13 and the buttons at the bounds; `isWeekUnavailable` books one week, which takes focus but cannot be chosen.           |
| `form`   | Inside Field and Form: `required` blocks the submit until a week is chosen, and the first day submits as `week=2026-11-15`.                                                              |

## Animation

```css
.Row[data-selected] .Day {
  background: oklch(14.5% 0 0deg);
  color: oklch(98.5% 0 0deg);
}
.Row:focus-visible {
  outline: 2px solid oklch(55.6% 0 0deg);
}
```

Nothing animates on its own: the selection and the month change in one step. The Row has `data-selected`, `data-current`, `data-disabled`, `data-unavailable`, `data-highlighted`, `data-value`, `data-week` and `data-week-year`; the WeekNumber has the row's state; the Cell and the Day add `data-today`, `data-outside-month`, `data-weekend` and `data-value`.
