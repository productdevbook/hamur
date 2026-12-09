# Week Picker

A button that shows the chosen week and opens a week calendar in a popup to pick it from.

## Usage

`WeekPicker` holds a `WeekPickerTrigger` and a `WeekPickerPortal` with a `WeekPickerPositioner`, a `WeekPickerPopup` and a `WeekPickerCalendar`. The Trigger draws lucide's `CalendarDays` and a `WeekPickerValue`, which shows the chosen week ("Week 46, Nov 8 – 14, 2026") or the placeholder; give the Trigger children of your own to replace the Value. The Calendar draws the [Week Calendar](/ui/components/week-calendar)'s content unless it has children, and `WeekPickerClose` closes the popup. Name the picker with a `Field` label or `aria-label` on the Trigger. The value, the week rule, the limits, `closeOnSelect` and the popup state are the headless [Week Picker](/docs/week-picker)'s Root props.

## Examples

| Example | Shows                                             |
| ------- | ------------------------------------------------- |
| Default | A picker in a Field with the current week chosen. |

## Notes

It follows shadcn's date picker page: an outline button, `w-64` and aligned to the start, that opens a [Popover](/ui/components/popover)'s content with `w-auto p-0` around the calendar, aligned to the button's start. The placeholder is the muted text the [Date Picker](/ui/components/date-picker) uses. Opening moves focus to the chosen week, or today's; a pressed week closes the popup and focus returns to the Trigger. This item takes Base UI's component ID as its slug and one name per Base UI part.
