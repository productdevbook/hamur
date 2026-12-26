# Date Picker

A field the reader types a date into, with a button that opens a calendar in a popup to pick it from.

## Usage

`DatePicker` holds a `DatePickerControl`, which is the field's box, and a `DatePickerPortal` with a `DatePickerPositioner`, a `DatePickerPopup` and a `DatePickerCalendar` for the popup. Inside the control, `DatePickerInput` draws the segments (month, day and year in the order of the locale), `DatePickerClear` empties them and `DatePickerTrigger` opens the popup; each has its icon and its name by default. Name the control (`aria-label`, or a `Field` label around the picker). `DatePickerPreset` sets a date from a function of today (`value={(today) => today}`) and `DatePickerClose` closes the popup. The value is an ISO date string; `min`, `max`, `isDateDisabled`, `isDateUnavailable`, `locale`, `visibleMonths`, `closeOnSelect` and the rest are the headless [Date Picker](/docs/date-picker)'s Root props. A `DatePickerCalendar` that shows more than one month needs `months` as well as the Root's `visibleMonths`.

To switch between days, months and years, set `views` on `DatePicker` to `['day', 'month', 'year']` and enable `views` on `DatePickerCalendar`. In Angular the calendar reads the root setting directly.

## Examples

| Example | Shows                                                   |
| ------- | ------------------------------------------------------- |
| Default | An input with the clear and calendar buttons beside it. |

## Notes

shadcn has no date picker item, only a page that composes a Popover and its Calendar around an outline button that shows the formatted date. This item follows that composition with the headless parts: the popup is the [Popover](/ui/components/popover)'s content with `w-auto p-0` around the [Calendar](/ui/components/calendar)'s markup, and the field is the [Input](/ui/components/input)'s box with ghost icon buttons in it. It differs in these places:

- The field is typed into: three segments with arrow-key stepping, not a button that shows a formatted date. The popup is an addition the reader can skip.
- The root is a `DatePicker` with the value, the limits and the popup state of the headless Date Picker (`open`, `onOpenChange`, `value`, `onValueChange`), in place of a `Popover` with a `Calendar` inside; there is no `mode`, and the value is a string, not a `Date`.
- The popup returns focus to the trigger, closes on a pressed day (`closeOnSelect`) and is named by the calendar's label.
- Each name is one Base UI part, so a part can be left out or replaced; `DatePickerPreset` and `DatePickerClose` have no counterpart in shadcn's page.
