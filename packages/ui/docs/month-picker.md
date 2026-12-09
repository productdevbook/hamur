# Month Picker

A field the reader types a month into, with a button that opens a month calendar in a popup to pick it from.

## Usage

The parts are the [Date Picker](/ui/components/date-picker)'s for a month: `MonthPicker` holds a `MonthPickerControl` with `MonthPickerInput`, `MonthPickerClear` and `MonthPickerTrigger`, and a `MonthPickerPortal` with a `MonthPickerPositioner`, a `MonthPickerPopup` and a `MonthPickerCalendar`. Name the control (`aria-label`, or a `Field` label around the picker). `MonthPickerPreset` sets a month from a function of the current month and `MonthPickerClose` closes the popup. The value is a `'2026-11'` string; `min`, `max`, `isMonthDisabled`, `isMonthUnavailable`, `locale`, `visibleYears`, `closeOnSelect` and the rest are the headless [Month Picker](/docs/month-picker)'s Root props.

## Examples

| Example | Shows                                                   |
| ------- | ------------------------------------------------------- |
| Default | An input with the clear and calendar buttons beside it. |

## Notes

shadcn has no month picker. This item follows the [Date Picker](/ui/components/date-picker)'s composition with the [Month Calendar](/ui/components/month-calendar)'s markup in the popup, so it differs from shadcn's date picker page in the same places. The calendar in the popup has no box of its own, since the popup draws it.
