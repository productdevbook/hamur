# AvailabilityGrid

## Intro

A week, or a list of dates, as columns and times of day as rows, on which a person paints the times they are free, and on which the answers of several people are read back as a heat view. It fits working hours and meeting polls.

The platform alone is enough for much of this. A short, fixed list of choices is a set of checkboxes, and one opening and closing time per day is two `<input type="time">`. Use the grid when a person marks many slots across several days and needs to see them together.

The value is a list of ranges, `{ day, start, end }`, sorted and with touching ranges merged. `day` is a weekday from 0 (Sunday) to 6 or a date `YYYY-MM-DD`; `start` and `end` are wall-clock `HH:mm` strings, `end` exclusive and `'24:00'` allowed. Nothing is converted between time zones, and a range across midnight is two ranges. Painting adds or removes minutes, so what lies off the slots or outside `minTime` and `maxTime` stays as it was.

A press previews and the release commits, so `onValueChange` runs once per drag. The first slot decides whether a drag adds or removes, unless `paintMode` says which. A finger swipes to scroll and holds, then drags, to paint; `touchMode="drag"` paints at once and stops the grid from scrolling under the finger. With `responses` each slot gets a level from how many are free, and `readOnly` leaves the grid for reading.



## Pattern

Data grid with selectable cells (APG), one tab stop

## Keyboard

| Keys                                              | Does                                                                | Part | Test                                                                                                                       |
| ------------------------------------------------- | ------------------------------------------------------------------- | ---- | -------------------------------------------------------------------------------------------------------------------------- |
| `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight` | Moves a slot or a day; from the first row and column, to the header | Grid | `../../ui/src/availability-grid/AvailabilityGrid.test.tsx` "moves with $name $init to day $day at $time"                   |
| `ArrowLeft`, `ArrowRight`                         | Swapped in a right-to-left layout                                   | Grid | `../../ui/src/availability-grid/AvailabilityGrid.test.tsx` "swaps ArrowLeft and ArrowRight right to left"                  |
| `Home`, `End`                                     | Moves to the first or the last day at this time                     | Cell | `../../ui/src/availability-grid/AvailabilityGrid.test.tsx` "moves with $name $init to day $day at $time"                   |
| `Ctrl+Home`, `Ctrl+End`                           | Moves to the first or the last slot                                 | Grid | `../../ui/src/availability-grid/AvailabilityGrid.test.tsx` "moves with $name $init to day $day at $time"                   |
| `PageUp`, `PageDown`                              | Moves an hour up or down                                            | Grid | `../../ui/src/availability-grid/AvailabilityGrid.test.tsx` "moves with $name $init to day $day at $time"                   |
| `Space`, `Enter`                                  | Toggles the slot; on a header, the whole day or time                | Cell | `../../ui/src/availability-grid/AvailabilityGrid.test.tsx` "toggles the slot with "%s""                                    |
| `Shift` + arrows, `PageUp`, `PageDown`            | Paints the rectangle from the anchor; shrinking it puts back        | Cell | `../../ui/src/availability-grid/AvailabilityGrid.test.tsx` "grows and shrinks a rectangle with Shift and the arrows"       |
| `Shift+Space`, `Ctrl+Space`                       | Toggles the time on every day, or the whole day                     | Cell | `../../ui/src/availability-grid/AvailabilityGrid.test.tsx` "toggles the time with Shift+Space and the day with Ctrl+Space" |
| `Ctrl+A`, `Cmd+A`                                 | Selects every slot; again, clears                                   | Grid | `../../ui/src/availability-grid/AvailabilityGrid.test.tsx` "selects all with %s+A, then clears"                            |
| `Delete`, `Backspace`                             | Erases the slot or the rectangle                                    | Cell | `../../ui/src/availability-grid/AvailabilityGrid.test.tsx` "erases with %s"                                                |
| `Escape`                                          | Cancels a drag, or undoes the rectangle just painted                | Grid | `../../ui/src/availability-grid/AvailabilityGrid.test.tsx` "puts back what a rectangle painted over with Escape"           |

## Accessibility

| Part                  | Sets                                                                                                                  | So that                                                                  |
| --------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Grid                  | `role="grid"`, named by the Caption, the Field label or `labels.grid`; `aria-multiselectable`                         | a reader switches to its grid keys and knows several slots can be chosen |
| Cell                  | a name with the day and the times, `aria-selected`; with `responses` the count in the name and who in the description | a slot is understood without the headers, which not every reader repeats |
| DayHeader, TimeHeader | a button named by the day or time, `aria-pressed` `true`, `false` or `mixed`                                          | a whole day or time is painted with one press, without dragging          |
| ActiveCell            | `aria-hidden`                                                                                                         | the visible text is not read a second time                               |
| Root                  | a polite status region                                                                                                | a paint that changed several slots, or a canceled one, is announced      |

- An unavailable slot has `aria-disabled` and no `aria-selected`. In a read-only or disabled grid the header buttons are `aria-disabled` and are not reached by the arrows.
- A click, which is what a screen reader's double-tap sends, toggles a slot. Nothing needs a drag.
- Do not tell selected and unselected apart by hue alone, keep them and the focus ring at 3:1 against each other, and give forced colours a system colour or a shape.
- Keep a slot at least 24 by 24 CSS pixels, or space the slots so that targets of that size do not overlap. A long day scrolls under sticky headers, and the focused slot is scrolled clear of them.

## Focus order

1. The grid is one Tab stop: the first selected slot, else the first, and then the one last focused.
2. The arrows move inside it and reach the header buttons; Tab leaves it.
3. A disabled grid has no Tab stop.

## Or something else

| Component                           | Pick it when                                       |
| ----------------------------------- | -------------------------------------------------- |
| [Calendar](calendar)                | whole days are picked, not times                   |
| [Scheduler](scheduler)              | one span is picked on a calendar that shows events |
| [CheckboxGroup](checkbox-group)     | the choices are few and have names of their own    |
| [CalendarHeatmap](calendar-heatmap) | values per day are shown over months               |

## Examples

| Example   | How                                                                                                                        |
| --------- | -------------------------------------------------------------------------------------------------------------------------- |
| `hero`    | Working hours, Monday to Friday, controlled, with the hours per week under the grid.                                       |
| `poll`    | Five people on four dates as a read-only heat view, with the ActiveCell and a Legend.                                      |
| `actions` | A Toggle Group bound to `paintMode`, a lunch break that cannot be painted, and Copy Monday and Clear buttons on the value. |
| `form`    | A required grid in a Field and a Form, sent as JSON, with a reset.                                                         |

## Animation

AvailabilityGrid has no open or close state to animate. Style the slots from their data attributes: `data-selected`, `data-partial`, `data-preview` while dragging, `data-unavailable`, `data-range-start`, `data-range-end`, `data-hour-start` and `data-level` with `--availability-grid-level`. Keep the change immediate while painting; a transition on a background makes the drag feel behind the pointer.
