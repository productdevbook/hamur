# TimeRangePicker

## Intro

Two [TimeField](time-field) inputs, a start and an end, with a list of times in a popup that picks both. The value is `{ start, end }` with `HH:mm` strings, or `null`. The first pick sets the start and keeps the popup open, the second commits the range and closes it; a start alone is never reported.

It is the [TimePicker](time-picker) with a range value, and the [DateRangePicker](date-range-picker)'s `Input`, `Separator` and `Clear`. While the end is picked the list runs from the start on. With `overnight`, an end at or before the start is on the next day, so `22:00` to `06:00` is a night shift and the end list runs through midnight; without it the end is invalid and the Field shows "End time is before start time".

## Pattern

Date picker dialog (APG) holding a listbox of times, two time fields

## Keyboard

| Keys             | Does                                                                              | Part | Test                                                                                                                                                   |
| ---------------- | --------------------------------------------------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Enter`, `Space` | On a time: the first pick sets the start, the second commits the range and closes | List | `../behavior-tests/src/time-range-picker/TimeRangePicker.test.tsx` "picks the start, then the end from the times after it, and commits the range once" |

The keys of the segments are the [TimeField](time-field)'s and those of the list the [TimePicker](time-picker)'s.

## Accessibility

| Part      | Sets                                                              | So that                                |
| --------- | ----------------------------------------------------------------- | -------------------------------------- |
| Control   | `role="group"` named by the Field label; the Field's validity     | the pair is announced as one control   |
| Input     | `role="group"` named "Start time" or "End time" (from `labels`)   | each end is found and named on its own |
| Trigger   | `aria-label` "Choose times" or "Change times, 9:00 AM to 5:00 PM" | the button says what the range is now  |
| Separator | `aria-hidden`                                                     | the dash is not read                   |

- Forms: each input renders its own visually hidden `input type="time"`, named `name-start` and `name-end`.
- Everything else (modality, focus return, `closeOnSelect`, `labels`) is as in [TimePicker](time-picker).

## Focus order

1. The segments of the start input, then those of the end input; Clear is out of the order; then the Trigger.
2. Opening moves focus to the start time in the list, else the next one from now.
3. Closing returns focus to the trigger, or to the segment the popup was opened from.

## Or something else

| Component                            | Pick it when          |
| ------------------------------------ | --------------------- |
| [TimePicker](time-picker)            | the value is one time |
| [DateRangePicker](date-range-picker) | the range is of days  |

## Examples

| Example  | How                                                                                                               |
| -------- | ----------------------------------------------------------------------------------------------------------------- |
| `hero`   | A night shift from 10:00 PM to 6:00 AM with `overnight`, from a list of times every hour.                         |
| `limits` | `min` and `max` limit the list to 9:00 AM to 5:00 PM every half hour; the end list starts after the chosen start. |

## Animation

The popup animates like a Popover's: style `data-starting-style` and `data-ending-style` on the Popup.
