# MonthRangePicker

## Intro

Two [MonthField](month-field) inputs, a start and an end, with a month grid in a popup that picks the whole range. The value is `{ start, end }` with HTML month strings, or `null`. The first press in the grid sets the start and keeps the popup open, the second commits the range, ordered, and closes it; a start alone is never reported. An end typed before the start is not swapped: the end input is invalid and the Field shows "End month is before start month".

It is the [DateRangePicker](date-range-picker) with the unit changed, and the grid is composed from the [MonthRangeCalendar](month-range-calendar) parts. A pending start is kept through the year view. The first Escape cancels a pending start and the second closes the popup. `Preset` takes a range or a function of today's month, such as "This quarter" or "Last 6 months". A quarter or a half-year is such a range of months.

## Pattern

Date picker dialog (APG) with a grid of months, two month fields

## Keyboard

| Keys             | Does                                                                                | Part   | Test                                                                                                                                               |
| ---------------- | ----------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space` | On a month: the first press sets the start, the second commits the range and closes | Popup  | `../behavior-tests/src/month-range-picker/MonthRangePicker.test.tsx` "sets the anchor with the first press and commits and closes with the second" |
| `Escape`         | With a pending start: cancels it and keeps the popup open. Then: closes the popup   | Popup  | `../behavior-tests/src/month-range-picker/MonthRangePicker.test.tsx` "cancels the anchor with the first Escape and closes with the second"         |
| `Enter`, `Space` | On a preset: sets its range and closes                                              | Preset | `../behavior-tests/src/month-range-picker/MonthRangePicker.test.tsx` "commits the last six months from a Preset with item-press"                   |

The keys of the segments are the [MonthField](month-field)'s and those of the grid the [MonthRangeCalendar](month-range-calendar)'s; see [MonthPicker](month-picker) for opening and closing.

## Accessibility

| Part      | Sets                                                                                             | So that                                                      |
| --------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| Control   | `role="group"` named by the Field label; the Field's validity                                    | the pair is announced as one control                         |
| Input     | `role="group"` named "Start month" or "End month" (from `labels`)                                | each end is found and named on its own                       |
| Trigger   | `aria-label` "Choose months" or "Change months, February 2026 to April 2026"                     | the button says what the range is now                        |
| Popup     | `role="dialog"` named "Choose months"; the grid announces the pending start in its status region | the first press is confirmed and the second end is asked for |
| Separator | `aria-hidden`                                                                                    | the dash is not read                                         |

- Forms: each input renders its own visually hidden `input type="month"`, named `name-start` and `name-end`; one more unnamed input carries the range's validity.
- Everything else (modality, focus return, `closeOnSelect`, `labels`) is as in [DateRangePicker](date-range-picker).

## Focus order

1. The segments of the start input, then those of the end input; Clear is out of the order; then the Trigger.
2. Opening moves focus to the start of the range (else this month) in the grid; the presets come in DOM order before it.
3. Closing returns focus to the trigger, or to the segment the popup was opened from.

## Or something else

| Component                                  | Pick it when                             |
| ------------------------------------------ | ---------------------------------------- |
| [MonthPicker](month-picker)                | the value is one month                   |
| [MonthRangeCalendar](month-range-calendar) | the range grid is always visible, inline |
| [DateRangePicker](date-range-picker)       | the range is of days                     |

## Examples

| Example  | How                                                                                                                               |
| -------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `hero`   | A reporting period with the presets "This quarter" and "Last 6 months", resolved against today's month, beside the grid.          |
| `limits` | `min` and `max` limit the range to February to October 2026: the grid disables the months outside it and both navigation buttons. |

## Coming from @base-ui/react

MonthRangePicker takes Popover's Positioner, so decision 91 applies (`BREAKING.md`, and [Popover](popover)'s section): a Positioner written without its Portal renders in place in the browser's top layer instead of throwing "<MonthRangePicker.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<MonthRangePicker.Root>
  <MonthRangePicker.Control>
    <MonthRangePicker.Input type="start" />
    <MonthRangePicker.Input type="end" />
    <MonthRangePicker.Trigger>Open</MonthRangePicker.Trigger>
  </MonthRangePicker.Control>
  <MonthRangePicker.Positioner>
    <MonthRangePicker.Popup>…</MonthRangePicker.Popup>
  </MonthRangePicker.Positioner>
</MonthRangePicker.Root>
```

In Angular, drop the `ng-template` of the Portal and keep the Positioner where it is.

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.

## Animation

The popup animates like a Popover's: style `data-starting-style` and `data-ending-style` on the Popup.
