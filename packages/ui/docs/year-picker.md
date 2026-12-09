# Year Picker

A field the reader types a year into, with a button that opens a year calendar in a popup to pick it from.

## Usage

The parts are the [Date Picker](/ui/components/date-picker)'s for a year: `YearPicker` holds a `YearPickerControl` with `YearPickerInput`, `YearPickerClear` and `YearPickerTrigger`, and a `YearPickerPortal` with a `YearPickerPositioner`, a `YearPickerPopup` and a `YearPickerCalendar`. Name the control (`aria-label`, or a `Field` label around the picker). `YearPickerPreset` sets a year from a function of the current year and `YearPickerClose` closes the popup. The value is a `'2026'` string; `min`, `max`, `isYearDisabled`, `isYearUnavailable`, `locale`, `yearsPerPage`, `closeOnSelect` and the rest are the headless [Year Picker](/docs/year-picker)'s Root props.

## Examples

| Example | Shows                                                   |
| ------- | ------------------------------------------------------- |
| Default | An input with the clear and calendar buttons beside it. |

## Notes

shadcn has no year picker. This item follows the [Date Picker](/ui/components/date-picker)'s composition with the [Year Calendar](/ui/components/year-calendar)'s markup in the popup, so it differs from shadcn's date picker page in the same places.
