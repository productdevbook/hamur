# Month Range Calendar

A month calendar where the reader picks a start month and an end month, with the months between them filled.

## Usage

`MonthRangeCalendar` is the [Month Calendar](/ui/components/month-calendar)'s markup on the range Root: the same buttons, heading, views, `visibleYears`, `min`, `max`, `locale`, `buttonVariant` and children. Its value is `{ start, end }`, `'2026-11'` strings, or `null`, and `onValueChange(value, eventDetails)` reports a range once, on the second press, ordered. Between the two presses the months from the first one to the one under the pointer or the focus are previewed with a lighter band, and Escape drops the pending start. The keys and the announcements come from the headless [Month Range Calendar](/docs/month-range-calendar).

## Examples

| Example | Shows                         |
| ------- | ----------------------------- |
| Default | A year with a quarter chosen. |

## Notes

The first and the last month are filled with the primary color, joined by a muted band across the months between them, as on the [Range Calendar](/ui/components/range-calendar). This item takes Base UI's component ID as its slug and imports the Month Calendar item's markup.
