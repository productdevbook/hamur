# Date Range Picker

Two fields the reader types a start date and an end date into, with a button that opens a calendar in a popup to pick the range from.

## Usage

The parts are the [Date Picker](/ui/components/date-picker)'s with a start and an end: put two `DateRangePickerInput`s in the `DateRangePickerControl`, `type="start"` and `type="end"`, with a `DateRangePickerSeparator` between them (an en dash by default), then `DateRangePickerClear` and `DateRangePickerTrigger`. The popup is a `DateRangePickerPortal`, `DateRangePickerPositioner`, `DateRangePickerPopup` and `DateRangePickerCalendar`, which picks the range in two presses. The value is `{ start, end }`, ISO date strings, or `null`. `visibleMonths` on the root and `months` on the calendar show more than one month; `DateRangePickerPreset` takes a function of today that returns a range, and `DateRangePickerClose` closes the popup. An end typed before the start is not swapped: the end field is marked invalid and the picker's value is `null` until it is fixed. The rest is the headless [Date Range Picker](/docs/date-range-picker)'s.

To switch between days, months and years, set `views` on `DateRangePicker` to `['day', 'month', 'year']` and enable `views` on `DateRangePickerCalendar`. In Angular the calendar reads the root setting directly.

## Examples

| Example | Shows                                               |
| ------- | --------------------------------------------------- |
| Default | Two inputs with a dash between them and two months. |

## Notes

shadcn has no date range picker item: its page composes a Popover and a Calendar with `mode="range"` around an outline button. This item follows the [Date Picker](/ui/components/date-picker)'s composition, so it differs from shadcn's in the same places, and the value is `{ start, end }` strings, not `{ from, to }` dates. It takes the Date Picker's control, segment, trigger, popup, preset and close classes, so the item requires it; the calendar is the [Calendar](/ui/components/calendar)'s markup on the range Root.
