# Year Range Calendar

A year calendar where the reader picks a start year and an end year, with the years between them filled.

## Usage

`YearRangeCalendar` is the [Year Calendar](/ui/components/year-calendar)'s markup on the range Root: the same buttons, heading, `yearsPerPage`, `min`, `max`, `locale`, `buttonVariant` and children. Its value is `{ start, end }`, `'2026'` strings, or `null`, and `onValueChange(value, eventDetails)` reports a range once, on the second press, ordered. Between the two presses the years from the first one to the one under the pointer or the focus are previewed with a lighter band, and Escape drops the pending start. The keys and the announcements come from the headless [Year Range Calendar](/docs/year-range-calendar).

## Examples

| Example | Shows                               |
| ------- | ----------------------------------- |
| Default | A page of years with a span chosen. |

## Notes

The ends are filled with the primary color and joined by a muted band, as on the [Range Calendar](/ui/components/range-calendar). This item takes Base UI's component ID as its slug and imports the Year Calendar item's markup.
