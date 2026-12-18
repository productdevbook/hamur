# YearRangeCalendar

## Intro

A page of years for choosing a first and a last year, such as model years or the years of a publication. The value is `{ start, end }` with four digit year strings, or `null`. The first press sets the start and the pointer or the arrow keys preview the range, across pages too; the second press commits it, ordered when the end is earlier. Escape cancels a pending start.

It has the [YearCalendar](year-calendar) parts and props; `isYearUnavailable` keeps a year from starting or ending a range.

## Pattern

Grid (APG date picker grid) of years with a range selection, the gridcell as the focus holder

## Keyboard

| Keys                                              | Does                                                                    | Part       | Test                                                                                                                       |
| ------------------------------------------------- | ----------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space`                                  | Sets the start, then commits the range, ordered when the end is earlier | Cell       | `../behavior-tests/src/neutral/calendarUnitSuite.tsx` "commits once on the second press, ordered when the end is earlier"  |
| `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown` | Moves focus and the preview, to the next page when it leaves this one   | Cell       | `../behavior-tests/src/year-range-calendar/YearRangeCalendar.test.tsx` "moves the preview with a key that leaves the page" |
| `Escape`                                          | Cancels a pending start                                                 | Cell       | `../behavior-tests/src/neutral/calendarUnitSuite.tsx` "cancels the anchor with Escape, which is consumed"                  |
| `Enter`, `Space` on Previous or Next              | Shows another page and keeps a pending start                            | PrevButton | `../behavior-tests/src/year-range-calendar/YearRangeCalendar.test.tsx` "keeps the anchor through Prev and Next"            |

## Accessibility

| Part     | Sets                                                                                                                        | So that                                                   |
| -------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Root     | `role="group"` named by `aria-label` or `Field.Label`; `data-range`                                                         | the calendar is one named control                         |
| YearGrid | `role="grid"` labelled by its Heading, `aria-multiselectable`                                                               | the years of a range are read as selected                 |
| Cell     | `aria-selected` on every year of the committed range; `data-range-start`, `data-range-end`, `data-in-range`, `data-preview` | the range is announced and styled with more than a colour |

- A status region says the pending start ("From 2021, choose the end year") and the committed range.
- Forms: two visually hidden `input type="number"`, `name-start` and `name-end`, submit both ends once.
- The rest is as in [YearCalendar](year-calendar).

## Focus order

1. `PrevButton` and `NextButton`, in the order you render them.
2. The grid is one tab stop: the start of the range, else this year, else the first enabled year.
3. `Tab` leaves the grid; a pending start stays until it is committed or cancelled.

## Or something else

| Component                                  | Pick it when                                            |
| ------------------------------------------ | ------------------------------------------------------- |
| [YearCalendar](year-calendar)              | the value is one year or a list of years                |
| [YearRangePicker](year-range-picker)       | both years are typed in fields with the grid in a popup |
| [MonthRangeCalendar](month-range-calendar) | the range is of months                                  |

## Examples

| Example      | How                                                                                                                                                              |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`       | Model years 2021 to 2024 in `defaultValue`: two presses commit a new range, and a backwards one is ordered.                                                      |
| `controlled` | `value` and `onValueChange` keep the range in state; buttons outside set it to a preset or clear it to `null`, and two presses or the keyboard commit a new one. |

## Animation

YearRangeCalendar has no open or close state to animate; style `data-range-start`, `data-range-end`, `data-in-range` and `data-preview` on the Cell or the Year directly.
