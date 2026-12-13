# CalendarHeatmap

## Intro

A range of days as a grid of shaded cells: weeks in columns and weekdays in rows (`orientation="horizontal"`, the default) or weeks in rows (`"vertical"`). `data` maps a date (`2026-03-10`) to a number; `start` and `end` set the range, which defaults to the year that ends on `end`, else on `today`. Each value is mapped to one of `levels` levels (5 by default, level 0 for no value) linearly up to the range's largest value, or by `getLevel`; a Cell writes it as `data-level` and as the CSS variable `--calendar-heatmap-level`. The Grid's function child gets the layout (`weeks`, `months`, `weekdays` and the body's `rows`), from which you render its header and body.

A day's name is its value and its full date ("4 contributions on Tuesday, March 10, 2026"): `getAriaValueText` turns a value into the application's words, and the same text is what `ActiveDay` shows for the focused or hovered day and what a Tooltip shows when each Cell is rendered as a `Tooltip.Trigger` of one detached Tooltip. `selectionMode` `'single'` or `'range'` makes the days choosable, with `value`, `defaultValue` and `onValueChange`; the default `'none'` keeps the grid read-only. `locale` defaults to `'en-US'` and dates are calendar dates, never shifted by a time zone, so the server and the browser render the same weeks. `labels` sets every text the component adds.

## Pattern

Data grid (APG) of dates, read like the date grid of the APG date picker

## Keyboard

| Keys                         | Does                                                                                           | Part | Test                                                                                                                                                        |
| ---------------------------- | ---------------------------------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ArrowUp`, `ArrowDown`       | Moves focus a day in the horizontal grid; a week in the vertical one                           | Cell | `../behavior-tests/src/calendar-heatmap/CalendarHeatmap.test.tsx` "moves a day with Up and Down and a week with Left and Right in the horizontal grid"       |
| `ArrowLeft`, `ArrowRight`    | Moves focus a week in the horizontal grid; a day in the vertical one; swapped in right to left | Cell | `../behavior-tests/src/calendar-heatmap/CalendarHeatmap.test.tsx` "moves a week with Down and a day with Right in the vertical grid"                         |
| `Home`, `End`, `PageUp`      | Moves to the first or last day of the week, or a month back (`PageDown` forward, with `Shift` a year) | Cell | `../behavior-tests/src/calendar-heatmap/CalendarHeatmap.test.tsx` "goes to the week ends with Home and End and a month back with PageUp"               |
| `Ctrl+Home`, `Ctrl+End`      | Moves to the first or last day of the range; no key leaves the range                           | Cell | `../behavior-tests/src/calendar-heatmap/CalendarHeatmap.test.tsx` "goes to the range ends with Ctrl+Home and Ctrl+End and stays inside the range"            |
| `Enter`, `Space`             | Chooses the focused day; with `selectionMode="range"`, starts the range, then ends it           | Cell | `../behavior-tests/src/calendar-heatmap/CalendarHeatmap.test.tsx` "selects a day on click and Enter, with explicit aria-selected"                            |
| `Escape`                     | Cancels a range that is not finished, and says so in the status region                         | Grid | `../behavior-tests/src/calendar-heatmap/CalendarHeatmap.test.tsx` "selects a range in two presses, announced in a status region, and Escape cancels"        |
| `Tab`                        | Enters on today, else on the range's last day; leaves the grid                                 | Grid | `../behavior-tests/src/calendar-heatmap/CalendarHeatmap.test.tsx` "holds one tab stop, on today"                                                            |

The keys move by date, then focus the date's cell, so `Home` and `End` are the week's ends in both orientations. Keys with `Alt` or `Meta` are left to the page.

## Accessibility

| Part          | Sets                                                                                                                       | So that                                                                          |
| ------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Grid          | `role="grid"` on a `table`, named by its Caption or by `aria-label` "Activity, " and the range; `aria-multiselectable` with a range | the grid is one control that says what it shows                                 |
| MonthHeader   | `th` with `scope="col"` and `colspan` (`scope="row"`, `rowspan` in the vertical grid); the short name, the long one as `abbr` and `aria-label` | a day's month is read as "March" when focus enters its column            |
| WeekdayHeader | `th` with `scope="row"` (`"col"` in the vertical grid); the short name, the long one as `abbr` and `aria-label`             | a day's weekday is read as "Tuesday"                                             |
| Cell          | `role="gridcell"`, roving `tabindex`, `aria-label` the value and the full date, `aria-current="date"` on today             | each day says its value in words, not only by its shade (WCAG 1.4.1)             |
| Cell          | `aria-selected` only with `selectionMode`; `aria-describedby` the LegendItem of its level once the Legend is there          | a read-only grid does not announce "not selected" on every day                   |
| LegendItem    | an id, and the values its level covers ("4 to 6") unless you give it content                                               | the shades have a key, in text                                                   |
| ActiveDay     | the focused or hovered day's text, `aria-hidden`                                                                           | a touch or pointer user sees the value; a screen reader hears it once, on the cell |
| Root          | a polite status region while `selectionMode="range"` that says the range's start, the chosen range and a cancel                  | a range in two presses is announced at each step                                 |

- A Cell outside the range (the first and last weeks' padding) has no name, no tab stop and no level.
- The Tooltip is composed: one `Tooltip.Root` with a handle and each Cell rendered as its `Tooltip.Trigger`. It opens on hover and focus, closes on `Escape` and stays while hovered (WCAG 1.4.13). The hero places it above the cell so it does not cover the focused one. In the web elements the Grid renders its own cells, so the hero there uses `ActiveDay` alone.
- Target size: a year in 11 px cells is the dense view the Essential exception of WCAG 2.5.8 covers; the `range` example shows the vertical grid with 24 px cells, which meets the minimum.
- Forced colours: the examples draw the level as a square of its size inside the cell, as shades are gone.
- Screen readers: how VoiceOver, NVDA and JAWS read the header relationships of a grid this wide has not been tested by hand.

## Focus order

1. The grid is one tab stop: the focused day, else the chosen day, else today, else the range's last day. Nothing takes focus on mount.
2. The Viewport scrolls the range's end into view on mount and keeps the focused cell in view, clear of a sticky weekday column (`scroll-padding-inline-start`).
3. `Tab` leaves the grid for the Legend's and the page's next control.

## Or something else

| Component                       | Pick it when                                                   |
| ------------------------------- | -------------------------------------------------------------- |
| [Calendar](calendar)            | the days are for choosing a date, a month at a time            |
| [RangeCalendar](range-calendar) | the choice is a span of days and the values do not matter      |
| [Scheduler](scheduler)          | the days hold events with times, not one number                |

## Examples

| Example      | How                                                                                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`       | A year of contributions up to `today`, a sticky weekday column, a Legend from "Less" to "More", a Tooltip on every Cell and the ActiveDay; `getAriaValueText` with `Intl.PluralRules`. |
| `range`      | January to June, weeks from Monday (`firstDayOfWeek={1}`) in the vertical grid with 24 px cells; `getLevel` maps a run's distance to four levels the Legend names.       |
| `controlled` | `selectionMode="range"` with `value` and `onValueChange`; the page sums the chosen days and Clear empties the value.                                                     |

## Animation

```css
.Cell {
  background: color-mix(
    in oklab,
    oklch(55.6% 0.17 150deg) calc(var(--calendar-heatmap-level) * 25%),
    oklch(97% 0 0deg)
  );
  transition: background-color 0.2s;
}
.Cell:focus-visible {
  outline: 2px solid oklch(14.5% 0 0deg);
}
```

Nothing animates on its own. A Cell has `data-level`, `data-empty`, `data-padding`, `data-today`, `data-weekend`, `data-highlighted`, `data-selected`, `data-range-start`, `data-range-end`, `data-in-range` and `data-preview`; the Root and the Grid have `data-orientation`, and the Root `data-selection-mode`.
