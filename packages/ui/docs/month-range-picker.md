# Month Range Picker

Two fields the reader types a start month and an end month into, with a button that opens a month calendar in a popup to pick the range from.

## Usage

The parts are the [Month Picker](/ui/components/month-picker)'s with a start and an end: put two `MonthRangePickerInput`s in the `MonthRangePickerControl`, `type="start"` and `type="end"`, with a `MonthRangePickerSeparator` between them (an en dash by default), then `MonthRangePickerClear` and `MonthRangePickerTrigger`. The popup is a `MonthRangePickerPortal`, `MonthRangePickerPositioner`, `MonthRangePickerPopup` and `MonthRangePickerCalendar`, which picks the range in two presses. The value is `{ start, end }`, `'2026-11'` strings, or `null`. An end typed before the start is not swapped: the end field is marked invalid and the picker's value is `null` until it is fixed. The rest is the headless [Month Range Picker](/docs/month-range-picker)'s.

## Examples

| Example | Shows                                           |
| ------- | ----------------------------------------------- |
| Default | Two inputs with a dash between them and a year. |

## Notes

This item follows the [Date Range Picker](/ui/components/date-range-picker)'s composition. It takes the Month Picker's control, segment, trigger, popup, preset and close classes, so the item requires it; the calendar is the [Month Calendar](/ui/components/month-calendar)'s markup on the range Root.
