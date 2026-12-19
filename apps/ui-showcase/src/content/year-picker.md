# YearPicker

## Intro

A [YearField](year-field) with a page of years in a popup: the field is the primary input, a trigger button opens a dialog that holds a [YearCalendar](year-calendar), and both edit one value, a four digit year string such as `'2026'`. The field stays fully usable without the popup.

It is the [DatePicker](date-picker) with the unit changed, and the grid is composed from the YearCalendar parts inside `Calendar`. The popup opens on the value's page (else the page of this year) with focus on its year, moved so that it ends at `max` or starts at `min`. A year press commits and closes (with `closeOnSelect`). `Preset` takes a year or a function of this year.

## Pattern

Date picker dialog (APG) with a grid of years, and the field's Alt+ArrowDown from the combobox date picker

## Keyboard

| Keys              | Does                                                                           | Part    | Test                                                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------ | ------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space`  | On the trigger: opens the popup with focus on the value's year, else this year | Trigger | `../behavior-tests/src/year-picker/YearPicker.test.tsx` "opens on the value’s page with focus on its year"                             |
| `Alt` `ArrowDown` | On the segment: opens the popup                                                | Segment | `../behavior-tests/src/year-picker/YearPicker.test.tsx` "opens with Alt+ArrowDown on the segment"                                      |
| `Enter`, `Space`  | On a year: commits it, closes the popup and returns focus to the trigger       | Popup   | `../behavior-tests/src/year-picker/YearPicker.test.tsx` "commits a pressed year with pointer, closes and returns focus to the trigger" |
| `Escape`          | Closes the popup and returns focus to the trigger                              | Popup   | `../behavior-tests/src/year-picker/YearPicker.test.tsx` "closes with Escape and returns focus to the trigger"                          |

The keys inside the grid are the [YearCalendar](year-calendar)'s.

## Accessibility

| Part    | Sets                                                                                         | So that                                                  |
| ------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Control | `role="group"` named by the Field label; the Field's validity                                | the field is announced once, "Model year, group"         |
| Trigger | `aria-haspopup="dialog"`, `aria-expanded`; `aria-label` "Choose year" or "Change year, 2025" | the button says what it does and what the year is now    |
| Popup   | `role="dialog"` named "Choose year"                                                          | the dialog is announced on open                          |
| Close   | a button, "Close"                                                                            | a touch screen reader can leave a popup it cannot Escape |

- Forms: the Control renders one visually hidden `input type="number"` with `step="1"`, `name`, `min` and `max`, so the form submits `2025` once.
- The rest is as in [DatePicker](date-picker).

## Focus order

1. The year segment, then the Trigger; Clear is out of the order.
2. Opening moves focus to the year in the grid; Close comes after it.
3. Closing returns focus to the trigger, or to the segment the popup was opened from.

## Or something else

| Component                            | Pick it when                                |
| ------------------------------------ | ------------------------------------------- |
| [YearField](year-field)              | typing four digits is enough                |
| [YearCalendar](year-calendar)        | the page of years is always visible, inline |
| [YearRangePicker](year-range-picker) | the value is a first and a last year        |

## Examples

| Example | How                                                                                                           |
| ------- | ------------------------------------------------------------------------------------------------------------- |
| `hero`  | A model year in a Field with `min` and `max`: the popup opens on the page that ends at 2027; Close and Clear. |
| `pages` | `yearsPerPage={6}` and `columns={3}`: a page of two rows of three years, with Next years moving by six.       |

## Coming from @base-ui/react

YearPicker takes Popover's Positioner, so decision 91 applies (`BREAKING.md`, and [Popover](popover)'s section): a Positioner written without its Portal renders in place in the browser's top layer instead of throwing "<YearPicker.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<YearPicker.Root>
  <YearPicker.Control>
    <YearPicker.Input />
    <YearPicker.Trigger>Open</YearPicker.Trigger>
  </YearPicker.Control>
  <YearPicker.Positioner>
    <YearPicker.Popup>…</YearPicker.Popup>
  </YearPicker.Positioner>
</YearPicker.Root>
```

In Angular, drop the `ng-template` of the Portal and keep the Positioner where it is.

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.

## Animation

The popup animates like a Popover's: style `data-starting-style` and `data-ending-style` on the Popup.
