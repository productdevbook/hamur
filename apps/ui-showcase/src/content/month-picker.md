# MonthPicker

## Intro

A [MonthField](month-field) with a month grid in a popup: the field is the primary input, a trigger button opens a dialog that holds a [MonthCalendar](month-calendar), and both edit one value, an HTML month string such as `'2026-11'`. The field stays fully usable without the popup. `onValueChange` is called only with a complete month or `null`, whether it was typed, picked in the grid or set by a preset.

It is the [DatePicker](date-picker) with the unit changed: `Control`, `Input`, `Segment`, `Clear`, `Trigger`, `Portal`, `Positioner`, `Popup`, `Calendar`, `Preset` and `Close`, with the grid composed from the MonthCalendar parts inside `Calendar`. The popup opens on the value's year (else this year) with focus on its month; a month typed with its year moves the open grid there. The caption button (the MonthCalendar ViewTrigger) shows a page of years in the same popup: a year press shows its months and keeps the popup open, a month press commits and closes (with `closeOnSelect`). `Preset` takes a month or a function of today's month (`(today) => today` is "This month").

## Pattern

Date picker dialog (APG) with a grid of months, and the field's Alt+ArrowDown from the combobox date picker

## Keyboard

| Keys              | Does                                                                                  | Part     | Test                                                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space`  | On the trigger: opens the popup with focus on the value's month, else this month      | Trigger  | `../behavior-tests/src/month-picker/MonthPicker.test.tsx` "opens on the value’s year with focus on its month"                         |
| `Alt` `ArrowDown` | On a segment: opens the popup; closing returns focus to that segment                  | Segment  | `../behavior-tests/src/month-picker/MonthPicker.test.tsx` "opens with Alt+ArrowDown on a segment"                                     |
| `Enter`, `Space`  | On a month: commits it, closes the popup and returns focus to the trigger             | Popup    | `../behavior-tests/src/month-picker/MonthPicker.test.tsx` "commits with Enter and reports keyboard"                                   |
| `Enter`, `Space`  | On the caption button: shows the years; a year shows its months, the popup stays open | Calendar | `../behavior-tests/src/month-picker/MonthPicker.test.tsx` "shows the years in the popup and returns to the months after a year press" |
| `Escape`          | Closes the popup from either view and returns focus to the trigger                    | Popup    | `../behavior-tests/src/month-picker/MonthPicker.test.tsx` "closes with Escape in the year view"                                       |

The keys inside the grid are the [MonthCalendar](month-calendar)'s, those of the segments the [MonthField](month-field)'s.

## Accessibility

| Part    | Sets                                                                                                    | So that                                                  |
| ------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Control | `role="group"` named by the Field label; the Field's validity                                           | the field is announced once, "Statement month, group"    |
| Trigger | `aria-haspopup="dialog"`, `aria-expanded`; `aria-label` "Choose month" or "Change month, December 2026" | the button says what it does and what the month is now   |
| Popup   | `role="dialog"` named "Choose month"; `aria-modal` only with `modal`                                    | the dialog is announced on open                          |
| Close   | a button, "Close"                                                                                       | a touch screen reader can leave a popup it cannot Escape |

- Forms: the Control renders one visually hidden `input type="month"` with `name`, `required`, `min` and `max`, so the form submits `2026-11` once.
- Non-modal by default, focus return, the Field's touched and dirty states and `labels` are as in [DatePicker](date-picker).

## Focus order

1. The month and year segments, then the Trigger; Clear is out of the order. Nothing takes focus on mount.
2. Opening moves focus to the month in the grid; the caption button and Close come in DOM order around it.
3. Closing returns focus to the trigger, or to the segment the popup was opened from.

## Or something else

| Component                              | Pick it when                                      |
| -------------------------------------- | ------------------------------------------------- |
| [MonthField](month-field)              | typing is enough and a grid would only add weight |
| [MonthCalendar](month-calendar)        | the grid is always visible, inline on the page    |
| [MonthRangePicker](month-range-picker) | the value is a first and a last month             |
| [DatePicker](date-picker)              | the value is a day                                |

## Examples

| Example  | How                                                                                                                                |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `hero`   | A statement month in a Field: type it or open the grid, whose caption button shows the years; Close and Clear.                     |
| `limits` | `min` and `max` disable the months outside March 2026 to February 2027: a disabled month is not chosen and a typed one is invalid. |

## Coming from @base-ui/react

MonthPicker takes Popover's Positioner, so decision 91 applies (`BREAKING.md`, and [Popover](popover)'s section): a Positioner written without its Portal renders in place in the browser's top layer instead of throwing "<MonthPicker.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<MonthPicker.Root>
  <MonthPicker.Control>
    <MonthPicker.Input />
    <MonthPicker.Trigger>Open</MonthPicker.Trigger>
  </MonthPicker.Control>
  <MonthPicker.Positioner>
    <MonthPicker.Popup>…</MonthPicker.Popup>
  </MonthPicker.Positioner>
</MonthPicker.Root>
```

In Angular, drop the `ng-template` of the Portal and keep the Positioner where it is.

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.

## Animation

The popup animates like a Popover's: style `data-starting-style` and `data-ending-style` on the Popup.
