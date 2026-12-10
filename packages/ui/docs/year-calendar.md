# Year Calendar

A page of years the reader moves through with the arrow keys or the previous and next buttons, and picks one year or several from.

## Usage

`YearCalendar` draws the previous and next buttons, a heading with the page's first and last year, and a grid of years. Give it a name (`aria-label`). The value is a `'2026'` string, or with `multiple` a list of them, and `onValueChange(value, eventDetails)` reports it; `null` means none. `min`, `max`, `isYearDisabled(year)` and `isYearUnavailable(year)` limit the choice, `yearsPerPage` (12 by default) and `columns` set the page, and `locale` sets the language. `buttonVariant` is the previous and next buttons' [Button](/ui/components/button) variant, `ghost` by default. To lay the calendar out yourself, pass children: `YearCalendarContent` is the default content, and each part has its own name. The keys, the form value and the ARIA structure come from the headless [Year Calendar](/docs/year-calendar).

## Examples

| Example | Shows                                    |
| ------- | ---------------------------------------- |
| Default | A page of twelve years with none chosen. |

## Notes

shadcn has no year calendar. This item draws the [Month Calendar](/ui/components/month-calendar)'s cells with years in them: the chosen year is filled with the primary color, the current year has a short bar under it and an unavailable one is struck through. This item takes Base UI's component ID as its slug and one name per Base UI part.
