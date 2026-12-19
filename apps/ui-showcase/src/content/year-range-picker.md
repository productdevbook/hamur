# YearRangePicker

## Intro

Two [YearField](year-field) inputs, a start and an end, with a page of years in a popup that picks the whole range. The value is `{ start, end }` with four digit year strings, or `null`. The first press sets the start and keeps the popup open, the second commits the range, ordered, and closes it. An end typed before the start is not swapped: the end input is invalid and the Field shows "End year is before start year".

It is the [DateRangePicker](date-range-picker) with the unit changed, and the grid is composed from the [YearRangeCalendar](year-range-calendar) parts. A pending start is kept across pages. The first Escape cancels a pending start and the second closes the popup. `Preset` takes a range or a function of this year.

## Pattern

Date picker dialog (APG) with a grid of years, two year fields

## Keyboard

| Keys             | Does                                                                               | Part   | Test                                                                                                                                             |
| ---------------- | ---------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Enter`, `Space` | On a year: the first press sets the start, the second commits the range and closes | Popup  | `../behavior-tests/src/year-range-picker/YearRangePicker.test.tsx` "sets the anchor with the first press and commits and closes with the second" |
| `Escape`         | With a pending start: cancels it and keeps the popup open. Then: closes the popup  | Popup  | `../behavior-tests/src/year-range-picker/YearRangePicker.test.tsx` "cancels the anchor with the first Escape and closes with the second"         |
| `Enter`, `Space` | On a preset: sets its range and closes                                             | Preset | `../behavior-tests/src/year-range-picker/YearRangePicker.test.tsx` "commits the last five years from a Preset with item-press"                   |

The keys of the segments are the [YearField](year-field)'s and those of the grid the [YearRangeCalendar](year-range-calendar)'s.

## Accessibility

| Part      | Sets                                                            | So that                                |
| --------- | --------------------------------------------------------------- | -------------------------------------- |
| Control   | `role="group"` named by the Field label; the Field's validity   | the pair is announced as one control   |
| Input     | `role="group"` named "Start year" or "End year" (from `labels`) | each end is found and named on its own |
| Trigger   | `aria-label` "Choose years" or "Change years, 2016 to 2018"     | the button says what the range is now  |
| Popup     | `role="dialog"` named "Choose years"                            | the dialog is announced on open        |
| Separator | `aria-hidden`                                                   | the dash is not read                   |

- Forms: each input renders its own visually hidden `input type="number"`, named `name-start` and `name-end`.
- The rest is as in [DateRangePicker](date-range-picker).

## Focus order

1. The start year segment, then the end year segment; Clear is out of the order; then the Trigger.
2. Opening moves focus to the start of the range (else this year) in the grid.
3. Closing returns focus to the trigger, or to the segment the popup was opened from.

## Or something else

| Component                                | Pick it when                             |
| ---------------------------------------- | ---------------------------------------- |
| [YearPicker](year-picker)                | the value is one year                    |
| [YearRangeCalendar](year-range-calendar) | the range grid is always visible, inline |
| [MonthRangePicker](month-range-picker)   | the range is of months                   |

## Examples

| Example  | How                                                                                                            |
| -------- | -------------------------------------------------------------------------------------------------------------- |
| `hero`   | Publication years in a Field with `max`: two presses commit a range, a backwards one is ordered; Close.        |
| `limits` | `min` and `max` start the page at 2012 and disable the years after 2020: two presses commit a range inside it. |

## Coming from @base-ui/react

## Coming from @base-ui/react

YearRangePicker takes Popover's Positioner, so decision 91 applies (`BREAKING.md`, and [Popover](popover)'s section): a Positioner written without its Portal renders in place in the browser's top layer instead of throwing "<YearRangePicker.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<YearRangePicker.Root>
  <YearRangePicker.Control>
    <YearRangePicker.Input type="start" />
    <YearRangePicker.Input type="end" />
    <YearRangePicker.Trigger>Open</YearRangePicker.Trigger>
  </YearRangePicker.Control>
  <YearRangePicker.Positioner>
    <YearRangePicker.Popup>…</YearRangePicker.Popup>
  </YearRangePicker.Positioner>
</YearRangePicker.Root>
```

In Angular, drop the `ng-template` of the Portal and keep the Positioner where it is.

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.

## Animation

The popup animates like a Popover's: style `data-starting-style` and `data-ending-style` on the Popup.
