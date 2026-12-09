# Year Range Picker

Two fields the reader types a start year and an end year into, with a button that opens a year calendar in a popup to pick the range from.

## Usage

The parts are the [Year Picker](/ui/components/year-picker)'s with a start and an end: put two `YearRangePickerInput`s in the `YearRangePickerControl`, `type="start"` and `type="end"`, with a `YearRangePickerSeparator` between them (an en dash by default), then `YearRangePickerClear` and `YearRangePickerTrigger`. The popup is a `YearRangePickerPortal`, `YearRangePickerPositioner`, `YearRangePickerPopup` and `YearRangePickerCalendar`, which picks the range in two presses. The value is `{ start, end }`, `'2026'` strings, or `null`. An end typed before the start is not swapped: the end field is marked invalid and the picker's value is `null` until it is fixed. The rest is the headless [Year Range Picker](/docs/year-range-picker)'s.

## Examples

| Example | Shows                                                    |
| ------- | -------------------------------------------------------- |
| Default | Two inputs with a dash between them and a page of years. |

## Notes

This item follows the [Date Range Picker](/ui/components/date-range-picker)'s composition. It takes the Year Picker's control, segment, trigger, popup, preset and close classes, so the item requires it; the calendar is the [Year Calendar](/ui/components/year-calendar)'s markup on the range Root.
