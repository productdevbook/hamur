# Time Range Picker

Two fields the reader types a start time and an end time into, with a button that opens a list of times in a popup to pick them from.

## Usage

The parts are the [Time Picker](/ui/components/time-picker)'s with a start and an end: put two `TimeRangePickerInput`s in the `TimeRangePickerControl`, `type="start"` and `type="end"`, with a `TimeRangePickerSeparator` between them (an en dash by default), then `TimeRangePickerClear` and `TimeRangePickerTrigger`. The popup is a `TimeRangePickerPortal`, `TimeRangePickerPositioner` and `TimeRangePickerPopup` around a `TimeRangePickerList`, which picks the range in two presses, or a `TimeRangePickerColumns` with a `TimeRangePickerColumn` per segment. The value is `{ start, end }`, `HH:mm` strings, or `null`. `overnight` on the root puts an end at or before the start on the next day, as a night shift does (`22:00` to `06:00`); without it that end is marked invalid. `TimeRangePickerPreset` sets a range from its `value` and `TimeRangePickerClose` closes the popup. The rest is the headless [Time Range Picker](/docs/time-range-picker)'s. In Angular, write the text of a `uiTimeRangePickerColumnLabel` between its tags.

## Examples

| Example | Shows                                                                     |
| ------- | ------------------------------------------------------------------------- |
| Default | Two inputs with a dash between them and a list of times every 30 minutes. |

## Notes

shadcn has no time range picker item. This item follows the [Time Picker](/ui/components/time-picker)'s composition with the [Date Range Picker](/ui/components/date-range-picker)'s control, input and separator, so it differs from shadcn's in the same places, and the value is `{ start, end }` strings, not dates. It takes their classes, so the item requires both.
