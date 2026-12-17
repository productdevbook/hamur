# Time Picker

A field the reader types a time into, with a button that opens a list of times in a popup to pick it from.

## Usage

`TimePicker` holds a `TimePickerControl`, which is the field's box, and a `TimePickerPortal` with a `TimePickerPositioner` and a `TimePickerPopup` for the popup. Inside the control, `TimePickerInput` draws the segments (hour, minute and, in a 12-hour locale, AM/PM), `TimePickerClear` empties them and `TimePickerTrigger` opens the popup; each has its icon and its name by default. Name the control (`aria-label`, or a `Field` label around the picker). The value is an `HH:mm` string, or `null`; `min`, `max`, `isTimeUnavailable`, `locale`, `hourCycle`, `granularity`, `closeOnSelect` and the rest are the headless [Time Picker](/docs/time-picker)'s Root props.

The popup holds one of two layouts. `TimePickerList` is a listbox with a `TimePickerOption` for each time from `min` through `max`, `step` seconds apart (15 minutes by default); the chosen time is filled, ticked and in medium weight, and a time that cannot be chosen is struck through. `TimePickerColumns` holds a `TimePickerColumn` per segment, each under a `TimePickerColumnLabel` in an element of your own: put the label and its column in one `div` with `flex flex-col gap-1`. `TimePickerPreset` sets a time from its `value` and `TimePickerClose` closes the popup. In Angular, write the text of a `uiTimePickerColumnLabel` between its tags.

## Examples

| Example | Shows                                                                                    |
| ------- | ---------------------------------------------------------------------------------------- |
| Default | A start time from 7:00 AM to 8:00 PM every 15 minutes, with the clear and clock buttons. |

## Notes

shadcn has no time picker item. This one follows the [Date Picker](/ui/components/date-picker)'s composition: the field is the Date Picker's control and segments, and the popup is the [Popover](/ui/components/popover)'s content, `w-auto`, around the times. It takes the Date Picker's control, segment, clear, trigger and preset classes, so the item requires it. It differs from a select of times in these places:

- The field is typed into, with arrow-key stepping on each segment; the popup is an addition the reader can skip.
- The rows are `listbox`'s: the chosen time is `primary` with a tick, so the state is not only a colour, and an unavailable time is muted and struck through.
- The popup returns focus to the trigger and closes on a chosen time (`closeOnSelect`).
- Each name is one Base UI part, so a part can be left out or replaced; `TimePickerPreset` and `TimePickerClose` have no counterpart in shadcn.
