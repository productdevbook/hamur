# DatePicker

## Intro

A [DateField](date-field) with a calendar popup: the field is the primary input, a trigger button opens a dialog that holds a [Calendar](calendar), and both edit one value, an ISO 8601 string such as `'2026-11-12'`. The field stays fully usable without the popup, by keyboard, by touch and by assistive technology; the popup is a second way to the same date. `onValueChange` is called only with a complete, real date or `null`, whether the date was typed, picked in the calendar or set by a preset.

It composes parts you already know. The `Control` is the field's group and the element the popup is anchored to; `Input`, `Segment` and `Clear` are the DateField parts; `Portal`, `Positioner`, `Popup` and `Close` are the Popover's; the calendar inside `Calendar` is composed from the [Calendar](calendar) parts (`Calendar.PrevButton`, `Calendar.Heading`, `Calendar.Grid` and the rest). Open state, dismissal, focus management and positioning are the Popover's, so `open`, `onOpenChange`, `actionsRef`, `modal`, `initialFocus` and `finalFocus` behave as they do there.

The calendar follows the field: a complete date moves it to that month, a month and a four digit year typed before the day move it too. Opening resets it to the value's month, or today's. A press on a segment while the popup is open does not close it, so a person can type and watch the calendar follow; pressing outside the control and the popup closes it. `closeOnSelect` (on by default) closes the popup when a day or a preset is chosen. `Preset` sets a date or a function of today (`(today) => ...`), which is why presets need no clock read in your render.

The calendar in the popup can have the month and year views: put `Calendar.ViewTrigger` in its caption and `Calendar.MonthGrid` or `Calendar.YearGrid` next to `Calendar.Grid`. `views={['day', 'year']}` goes from the days to the years in one press, which suits a birth date. A press on a year or a month only navigates and keeps the popup open; only a day commits. `defaultView` sets the view the popup opens on, and each opening starts there again.

Not in this version: a time in the popup (use [DateTimeField](date-time-field) and a Calendar), OK and Cancel buttons, a combobox role on the field (segments cannot carry it), a native `showPicker()` wrapper.

## Pattern

Date picker dialog (APG), with the field's Alt+ArrowDown from the combobox date picker

## Keyboard

| Keys                           | Does                                                                                         | Part    | Test                                                                                                              |
| ------------------------------ | -------------------------------------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space`               | On the trigger: opens the popup and moves focus to the highlighted day                       | Trigger | `../behavior-tests/src/date-picker/DatePicker.test.tsx` "opens with the keyboard on the trigger (Enter) and focuses the day" |
| `Alt` `ArrowDown`              | On a segment: opens the popup and moves focus to the highlighted day                         | Segment | `../behavior-tests/src/date-picker/DatePicker.test.tsx` "opens with Alt+ArrowDown on a segment and focuses the day" |
| `ArrowDown`                    | On a segment: steps the segment as in DateField; it does not open the popup                  | Segment | `../behavior-tests/src/date-picker/DatePicker.test.tsx` "does not open on a plain ArrowDown, which steps the segment" |
| `Enter`, `Space`               | On a day: chooses it, closes the popup (with `closeOnSelect`) and returns focus              | Popup   | `../behavior-tests/src/date-picker/DatePicker.test.tsx` "selects with Enter on a day and reports the keyboard"    |
| `Escape`                       | Closes the popup and returns focus to the trigger, or to the segment Alt+ArrowDown was used on | Popup   | `../behavior-tests/src/date-picker/DatePicker.test.tsx` "closes with Escape, returns focus to the trigger and reports escape-key" |
| `Alt` `ArrowUp`                | Inside the popup: closes it                                                                  | Popup   | `../behavior-tests/src/date-picker/DatePicker.test.tsx` "closes with Alt+ArrowUp inside the popup"                |
| `Enter`, `Space`               | On the caption button: shows the years (or the months); a year press keeps the popup open      | Calendar | `../behavior-tests/src/date-picker-views/DatePickerViews.test.tsx` "reaches the year view in one press with views={['day', 'year']}" |
| `Escape`                       | In the month or year view: closes the popup and returns focus to the trigger                  | Popup    | `../behavior-tests/src/date-picker-views/DatePickerViews.test.tsx` "closes from the month view with Escape and returns focus to the trigger" |
| `Tab`                          | Non-modal: from the last element of the popup closes it and continues after the trigger     | Popup   | `../behavior-tests/src/date-picker/DatePicker.test.tsx` "closes when Tab leaves the popup (non-modal) and moves on to the next element" |

The keys inside the grid (arrows, `Home`, `End`, `PageUp`, `PageDown`) are the [Calendar](calendar)'s; the keys of the segments are the [DateField](date-field)'s.

## Accessibility

| Part    | Sets                                                                                                      | So that                                                                                       |
| ------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Control | `role="group"`, named by the Field label (or `aria-label`); the Field's validity, a data attribute while open | the group is announced once, "Birthday, group", and the error is on the segments              |
| Trigger | `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls`; `aria-label` "Choose date" or "Change date, Saturday, November 7, 2026" | the button says what it does and what the date is now                           |
| Trigger | `aria-disabled` while `readOnly`                                                                          | a read only picker does not open, and says so                                                 |
| Popup   | `role="dialog"` named "Choose date" (or your `aria-label`); `aria-modal` only with `modal`                | a screen reader announces the dialog on open; the page is not hidden unless it is inert       |
| Close   | a button, "Close"                                                                                         | a touch screen reader can leave a popup it cannot Escape                                      |

- Non-modal by default: the field stays usable beside the open popup, Tab leaves the popup and goes on to the next element after the trigger (WCAG 2.4.3), and no focus is trapped. `modal` makes the page inert and wraps Tab; `modal="trap-focus"` wraps Tab and leaves the page interactive.
- Focus moves to the highlighted day on open (the selected one, else today, else the first enabled day) and returns to the trigger on close, or to the segment when the popup was opened with Alt+ArrowDown.
- Forms: the Control renders one visually hidden native `input type="date"` that carries `name`, `required`, `min` and `max`, so the form submits `YYYY-MM-DD` once. The calendar has no name of its own and takes no part in the Field.
- Field: the Field is touched and validated when focus leaves the control and the popup, not when it moves between them. A typed date outside `min` and `max`, or one `isDateUnavailable` rejects, is invalid and `Field.Error` says why whether or not the popup was used.
- Texts: `labels` overrides the trigger, popup and Close names together with the segment and calendar texts.

## Focus order

1. Each segment is a tab stop, then Clear is out of the order, then the Trigger. Nothing takes focus on mount.
2. Opening moves focus into the popup, to the calendar day; presets and the Close button come in DOM order around it.
3. Closing returns focus to the trigger, or to the segment the popup was opened from.
4. Tab from the last tabbable element of a non-modal popup closes it and moves to the next element after the trigger.

## Or something else

| Component                            | Pick it when                                                                        |
| ------------------------------------ | ----------------------------------------------------------------------------------- |
| [DateField](date-field)              | typing is enough and a calendar would only add weight                               |
| [Calendar](calendar)                 | the calendar is always visible, inline on the page                                  |
| [DateRangePicker](date-range-picker) | the value is a range of dates (a stay, a report period)                             |
| [Popover](popover)                   | the popup holds something else than a date                                          |

## Examples

| Example             | How                                                                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `hero`              | A labelled picker in `en-US`: type the date or open the calendar from the trigger or with Alt+ArrowDown.                    |
| `limits`            | `min` and `max` with `isDateUnavailable` for weekends, in a Field: the calendar disables them and a typed one is invalid.  |
| `form`              | Inside Field and Form with `required` and a `name`: the date submits as `due=2026-11-12`.                                  |
| `views`             | A birth date with `views={['day', 'year']}`: the caption button shows a page of years, a year shows its November, and a day commits. |

## Coming from @base-ui/react

DatePicker takes Popover's Positioner, so decision 91 applies (`BREAKING.md`, and [Popover](popover)'s section): a Positioner written without its Portal renders in place in the browser's top layer instead of throwing "<DatePicker.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<DatePicker.Root>
  <DatePicker.Control>
    <DatePicker.Input />
    <DatePicker.Trigger>Open</DatePicker.Trigger>
  </DatePicker.Control>
  <DatePicker.Positioner>
    <DatePicker.Popup>…</DatePicker.Popup>
  </DatePicker.Positioner>
</DatePicker.Root>
```

In Angular, drop the `ng-template` of the Portal and keep the Positioner where it is.

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.

## Animation

The popup animates like a Popover's: style `data-starting-style` and `data-ending-style` on the Popup, and `data-popup-open` on the Control and the Trigger.
