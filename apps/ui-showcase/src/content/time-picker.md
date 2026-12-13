# TimePicker

## Intro

A [TimeField](time-field) with a popup that picks a time: the field is the primary input, a trigger button opens a dialog that holds a list of times, and both edit one value, an `HH:mm` string such as `'09:30'` (`HH:mm:ss` with `granularity="second"`). The field stays fully usable without the popup; the popup is a second way to the same time. `onValueChange` is called only with a complete time or `null`, whether it was typed, picked from the list or set by a preset.

It is the [DatePicker](date-picker) with the unit changed. The `Control` is the field's group and the element the popup is anchored to; `Input`, `Segment` and `Clear` are the TimeField parts; `Portal`, `Positioner`, `Popup` and `Close` are the Popover's, so `open`, `onOpenChange`, `actionsRef`, `modal`, `initialFocus` and `finalFocus` behave as they do there.

The popup holds one of two layouts. `List` is a listbox of the times from `min` (else `00:00`) by its `step` (in seconds, 15 minutes by default) through `max`; a `min` later than `max` runs through midnight, as a night shift does. A function child receives the options to render `Option` yourself. `Columns` holds a `Column` listbox per segment of the field, in the field's order and with the field's hour cycle: a 24-hour locale has no AM/PM column. A press in a column sets that segment and moves to the next column; the time is committed once every segment is set.

The list opens on the chosen time, else on the first time at or after `now`. `isTimeUnavailable` marks the times it rules out unavailable, and the field invalid when one is typed; `hideUnavailable` on `List` or `Column` leaves them out. `closeOnSelect` (on by default) closes the popup when a time or a preset is chosen. `Preset` sets a time.

An `Option` sets `data-selected`, `data-highlighted` and `data-unavailable`; `List` sets `data-empty` when no time is left.

Not in this version: a clock face, a duration, a time zone, seconds in the list without `granularity="second"`.

## Pattern

Date picker dialog (APG) holding a listbox of times, with the field's Alt+ArrowDown from the combobox date picker

## Keyboard

| Keys                                  | Does                                                                                           | Part    | Test                                                                                                                             |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space`                      | On the trigger: opens the popup and moves focus to the chosen time, else the next one from now | Trigger | `../behavior-tests/src/time-picker/TimePicker.test.tsx` "opens from the trigger and focuses the first time at or after now"      |
| `Alt` `ArrowDown`                     | On a segment: opens the popup                                                                  | Segment | `../behavior-tests/src/time-picker/TimePicker.test.tsx` "opens with Alt+ArrowDown on a segment"                                  |
| `ArrowDown`, `ArrowUp`, `Home`, `End` | Moves between the times; `Enter` picks the focused one and closes                              | List    | `../behavior-tests/src/time-picker/TimePicker.test.tsx` "moves with the arrow keys, Home and End, and picks with Enter"          |
| `ArrowDown`, `ArrowUp`                | Skips unavailable times                                                                        | List    | `../behavior-tests/src/time-picker/TimePicker.test.tsx` "skips unavailable times with the arrow keys and ignores a press on one" |
| `0`-`9`                               | Moves to the time typed                                                                        | List    | `../behavior-tests/src/time-picker/TimePicker.test.tsx` "moves to the time typed"                                                |
| `ArrowLeft`, `ArrowRight`             | Moves to the previous or next column                                                           | Column  | `../behavior-tests/src/time-picker/TimePicker.test.tsx` "moves between columns with Left and Right"                              |
| `Escape`                              | Closes the popup and returns focus to the trigger without a change                             | Popup   | `../behavior-tests/src/time-picker/TimePicker.test.tsx` "closes with Escape and returns focus to the trigger without a change"   |

The keys of the segments are the [TimeField](time-field)'s.

## Accessibility

| Part        | Sets                                                                                                                                                 | So that                                                              |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Control     | `role="group"`, named by the Field label; the Field's validity                                                                                       | the field is announced once, by its label                            |
| Trigger     | `aria-haspopup="dialog"`, `aria-expanded`; `aria-label` "Choose time" or "Change time, 9:30 AM"                                                      | the button says what it does and what the time is now                |
| Popup       | `role="dialog"` named "Choose time"; `aria-modal` only with `modal`                                                                                  | the dialog is announced on open                                      |
| List        | `role="listbox"` named "Times"                                                                                                                       | the times are read as one list                                       |
| Columns     | `role="group"`; each `Column` a `role="listbox"` named "Hours", "Minutes", "Seconds" or "AM/PM"                                                      | each column is read by its unit                                      |
| ColumnLabel | `aria-hidden`                                                                                                                                        | the visible heading is not read twice                                |
| Option      | `role="option"`, `aria-selected` on every option, `aria-disabled` on an unavailable one, one tab stop; a 12-hour hour named with its period ("9 AM") | the chosen time is read as selected and an unavailable one as dimmed |

- Non-modal by default, as the [DatePicker](date-picker): Tab leaves the popup and goes on after the trigger, and no focus is trapped.
- Forms: the Control renders one visually hidden native `input type="time"` that carries `name` and `required`, so the form submits `HH:mm` once.
- Texts: `labels` overrides the trigger, popup, list and column names together with the segment texts.

## Focus order

1. Each segment is a tab stop, then Clear is out of the order, then the Trigger. Nothing takes focus on mount.
2. Opening moves focus into the popup, to the chosen time or the next one from now; in columns, to the hour column.
3. Closing returns focus to the trigger, or to the segment the popup was opened from.

## Or something else

| Component                            | Pick it when                            |
| ------------------------------------ | --------------------------------------- |
| [TimeField](time-field)              | typing the time is enough               |
| [TimeRangePicker](time-range-picker) | the value is a start and an end time    |
| [DateTimeField](date-time-field)     | the value is a date and a time together |

## Examples

| Example   | How                                                                                                      |
| --------- | -------------------------------------------------------------------------------------------------------- |
| `hero`    | A start time from 7:00 AM to 8:00 PM every 15 minutes, built from the `List` function child, with Clear. |
| `columns` | Hour, minute and AM/PM columns every 5 minutes; switching the locale to `en-GB` drops the AM/PM column.  |

## Animation

The popup animates like a Popover's: style `data-starting-style` and `data-ending-style` on the Popup.
