# DateRangePicker

## Intro

Two [DateField](date-field) inputs, a start and an end, with a calendar popup that picks the whole range. The value is `{ start, end }` with ISO 8601 strings, or `null`. `onValueChange` is called only with a complete, ordered range or `null`: the first press in the calendar sets the start and keeps the popup open, the second commits the range and closes it, and a start alone is never reported.

Typing works on its own. Each end is a named group, "Start date" and "End date". A range exists only when both ends are complete and ordered. An end typed before the start is not swapped for you: the end input is invalid and the Field shows "End date is before start date", because the typed value is the person's evidence and a silent swap hides the mistake; the calendar, where direction is ambiguous, orders the two presses instead. The end can be typed first.

Closing by any path (outside press, Escape, Tab, the trigger) discards a pending start and keeps the previous range. The first Escape in the calendar cancels the pending start and the second closes the popup. Presets (`Preset`) set a range or a function of today, such as "Next 7 days". The picker shares its parts with [DatePicker](date-picker); `Input` takes `type="start"` or `type="end"` and `Separator` marks the gap between them.

Not in this version: choosing only one end from the calendar (type it in the input), minimum and maximum lengths of the range, non contiguous ranges, a time, OK and Cancel buttons.

## Pattern

Date picker dialog (APG), two date fields, with Alt+ArrowDown from the combobox date picker

## Keyboard

| Keys                  | Does                                                                                        | Part    | Test                                                                                                                              |
| --------------------- | ------------------------------------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `Alt` `ArrowDown`     | On a segment of either input: opens the popup; `Escape` returns focus to that segment       | Segment | `../behavior-tests/src/date-range-picker/DateRangePicker.test.tsx` "opens with Alt+ArrowDown on an end segment and returns focus there on Escape" |
| `Enter`, `Space`      | On a day: the first press sets the start, the second commits the range and closes           | Popup   | `../behavior-tests/src/date-range-picker/DateRangePicker.test.tsx` "commits on the second press, writes both inputs, closes and returns focus to the trigger" |
| `Escape`              | With a pending start: cancels it and keeps the popup open. Then: closes the popup           | Popup   | `../behavior-tests/src/date-range-picker/DateRangePicker.test.tsx` "cancels the pending start with the first Escape and closes with the second" |
| `Backspace`, `Delete` | In a segment of a committed range: clears it, and the value becomes `null`                  | Segment | `../behavior-tests/src/date-range-picker/DateRangePicker.test.tsx` "reports null when a committed range stops being ordered or loses a segment" |

The keys of the segments are the [DateField](date-field)'s and those of the grid the [RangeCalendar](range-calendar)'s; see [DatePicker](date-picker) for opening and closing.

## Accessibility

| Part    | Sets                                                                                                   | So that                                                                       |
| ------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Control | `role="group"` named by the Field label; the Field's validity                                          | the pair is announced as one control                                          |
| Input   | `role="group"` named "Start date" or "End date" (from `labels`)                                        | each end is found and named on its own                                        |
| Input   | the end input is `aria-invalid` on its segments when it is before the start                            | the error is on the element that has focus                                    |
| Trigger | `aria-haspopup="dialog"`, `aria-expanded`; `aria-label` "Choose dates" or "Change dates, <start> to <end>" | the button says what the range is now                                         |
| Popup   | `role="dialog"` named "Choose dates"; the calendar announces the pending start in its status region     | the first press is confirmed and the second end is asked for                  |
| Separator | `aria-hidden`                                                                                        | the dash is not read                                                          |

- Forms: each input renders its own visually hidden `input type="date"`, named `name-start` and `name-end`, so a form submits both once; the Control renders one more unnamed input that carries the range's validity (`required`, and the end before start message).
- Field: filled only when both ends exist; touched and validated when focus leaves the control and the popup.
- Everything else (modality, focus return, `closeOnSelect`, `labels`) is as in [DatePicker](date-picker).

## Focus order

1. The segments of the start input, then those of the end input, in the locale's order; Clear is out of the order; then the Trigger.
2. Opening moves focus to the start of the range (else today) in the calendar.
3. Closing returns focus to the trigger, or to the segment the popup was opened from.
4. Clear empties both inputs and focuses the first start segment.

## Or something else

| Component                   | Pick it when                                        |
| --------------------------- | --------------------------------------------------- |
| [DatePicker](date-picker)   | the value is one date                               |
| [RangeCalendar](range-calendar) | the range calendar is always visible, inline    |
| [DateField](date-field)     | two separate fields with their own meaning, not a range |

## Examples

| Example      | How                                                                                                                    |
| ------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `hero`       | A labelled range in `en-US`: type both ends or pick them in the calendar.                                              |
| `presets`    | Presets for "Next 7 days" and "This month", resolved against `today`, beside the calendar.                              |
| `two-months` | `visibleMonths={2}`: two months side by side, with a heading for each.                                                 |

## Coming from @base-ui/react

DateRangePicker takes Popover's Positioner, so decision 91 applies (`BREAKING.md`, and [Popover](popover)'s section): a Positioner written without its Portal renders in place in the browser's top layer instead of throwing "<DateRangePicker.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<DateRangePicker.Root>
  <DateRangePicker.Control>
    <DateRangePicker.Input type="start" />
    <DateRangePicker.Input type="end" />
    <DateRangePicker.Trigger>Open</DateRangePicker.Trigger>
  </DateRangePicker.Control>
  <DateRangePicker.Positioner>
    <DateRangePicker.Popup>…</DateRangePicker.Popup>
  </DateRangePicker.Positioner>
</DateRangePicker.Root>
```

In Angular, drop the `ng-template` of the Portal and keep the Positioner where it is.

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.

## Animation

The popup animates like a Popover's: style `data-starting-style` and `data-ending-style` on the Popup, and `data-popup-open` on the Control and the Trigger.
