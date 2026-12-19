# RangeCalendar

## Intro

A month grid for choosing a start and an end date. The first press sets the start, the pointer or the arrow keys preview the range, and the second press commits it, in order, as `{ start, end }` with ISO 8601 strings. Escape cancels a range that waits for its end. It has the same parts as [Calendar](calendar).

## Pattern

Grid (APG date picker grid), the gridcell as the focus holder

## Keyboard

| Keys                                        | Does                                                                                                            | Part | Test                                                                                                                             |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space`                            | Sets the start of a range; the second press commits it                                                          | Cell | `../behavior-tests/src/range-calendar/RangeCalendar.test.tsx` "C-KBD-5: previews with the arrow keys and commits with Enter"     |
| Arrows, `Home`, `End`, `PageUp`, `PageDown` | Move focus as in Calendar; with a start set, the range from the start to the focused day is previewed           | Cell | `../behavior-tests/src/range-calendar/RangeCalendar.test.tsx` "previews backwards from the anchor with the arrow keys"           |
| `Escape`                                    | Cancels the pending range; with none pending it is not consumed, so a popup around it can close                 | Cell | `../behavior-tests/src/range-calendar/RangeCalendar.test.tsx` "C-KBD-5: cancels the pending range"                               |
| `Enter` on an unavailable end               | Does nothing: `isDateUnavailable(date, anchor)` gets the start, so it can refuse ends that cross a booked night | Cell | `../behavior-tests/src/range-calendar/RangeCalendar.test.tsx` "receives the anchor and does nothing when the end is unavailable" |

## Accessibility

| Part | Sets                                                                                        | So that                                                                                                                   |
| ---- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Root | `role="group"`, `data-range`                                                                | the range calendar is one named control                                                                                   |
| Grid | `role="grid"`, `aria-multiselectable="true"`                                                | the days of the range are read as several selected cells                                                                  |
| Cell | `aria-selected="true"` on every day from the start to the end; the preview is not selection | a screen reader reads the committed range, not the pending one                                                            |
| Root | a visually hidden `role="status"` after the root                                            | "From Tuesday, November 10, 2026, choose the end date", the commit and the cancel are announced once, not every arrow key |

- `locale` defaults to `'en-US'` and `today` is read after mount unless you pass it; the example pins `locale="en-US"` and `today="2026-11-07"`, so the server render and the client agree.
- Target size: the day cells are 36 by 36 CSS px and Previous and Next 32 by 32, above the 24 by 24 of WCAG 2.5.8.
- The range has cues that are not only a colour: the ends are filled (`[data-range-start]`, `[data-range-end]`, both `[data-selected]`), the days between have a solid band (`[data-in-range]`), and the pending preview a dashed one (`[data-preview]`, `[data-preview-start]`, `[data-preview-end]`).

`name` submits `name-start` and `name-end` from two hidden `input type="date"`; both are empty without a committed range, and `required` blocks the submit until one is committed.

## Focus order

1. `PrevButton`, then `NextButton`, in the order you render them.
2. The grid is one tab stop, chosen as in Calendar: the day that last had focus, else a selected day, else today.
3. Arrow keys move focus inside the grid and extend the preview while a start is set.
4. `Tab` leaves the grid; the pending start stays until a second press, `Escape` or a new value.

## Or something else

| Component            | Pick it when                                         |
| -------------------- | ---------------------------------------------------- |
| [Calendar](calendar) | the choice is one date, or several unconnected dates |

## Examples

| Example       | How                                                                                                                                                                                                  |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`        | A stay from November 10 to 13 by `defaultValue`; a press sets the check-in, hovering or the arrow keys preview, a second press commits, and the readout shows the range `onValueChange` reports.     |
| `two-months`  | `visibleMonths={2}` with a Heading and a Grid per `offset`; Previous and Next move both months, and a trip can start in November and end in December.                                                |
| `unavailable` | `isDateUnavailable(date, anchor)` books November 17 and 18 and, once a start is set, refuses the days past them, so a stay cannot cross a booked night; booked days take focus but cannot be chosen. |

## Animation

RangeCalendar has no open or close state to animate; style the range attributes (`data-range-start`, `data-range-end`) and the other state attributes on the Cell or the Day directly.
