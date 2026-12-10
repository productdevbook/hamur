# WeekPicker

## Intro

A button that shows the chosen week and opens a [WeekCalendar](week-calendar) in a popup. The value is the week's first day as an ISO 8601 string (`'2026-11-08'`), the same as the calendar's, and the button reads it back as "Week 46, Nov 8 – 14, 2026", or "Choose week" while it is empty. A press or `Enter` on a week chooses it, closes the popup (with `closeOnSelect`, on by default) and returns focus to the trigger.

It composes parts you already know. `Trigger` is the button and `Value` its text; `placeholder` replaces the empty text and a function child gets the week to write it your way. `Portal`, `Positioner`, `Popup` and `Close` are the Popover's, so `open`, `onOpenChange`, `actionsRef`, `modal`, `initialFocus` and `finalFocus` behave as they do there. `Calendar` is a WeekCalendar root wired to the picker: compose it with the WeekCalendar parts (`WeekCalendar.Heading`, `WeekCalendar.Grid`, `WeekCalendar.Row` and the rest). The rule, the bounds and the locale are set on the Root: `weekRule`, `firstDayOfWeek`, `minimalDays`, `min`, `max`, `isWeekDisabled`, `isWeekUnavailable`, `locale`.

The popup opens on the value's month, or today's, with focus on its week. Inside a Field, the trigger is named by the label and its own text, so it is read with the week; the Root renders one hidden date input that carries `name`, `required`, `min` and `max`, so the form submits the first day once, and the Field is touched when focus leaves both the trigger and the popup. A form reset brings back `defaultValue`.

Not in this version: a typed week field, several months in the popup, and submitting the HTML week format (`2026-W46`), which the WeekCalendar helpers write from the week.

## Pattern

Date picker dialog (APG): a button that opens a dialog holding a week grid

## Keyboard

| Keys             | Does                                                                                      | Part    | Test                                                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space` | On the trigger: opens the popup and moves focus to the chosen week, else the current week | Trigger | `../behavior-tests/src/week-picker/WeekPicker.test.tsx` "opens with $name, sets aria-expanded and aria-controls"      |
| `Enter`, `Space` | On a week: chooses it, closes the popup (with `closeOnSelect`) and returns focus          | Popup   | `../behavior-tests/src/week-picker/WeekPicker.test.tsx` "commits the focused row with Enter and reports the keyboard" |
| `Escape`         | Closes the popup and returns focus to the trigger                                         | Popup   | `../behavior-tests/src/week-picker/WeekPicker.test.tsx` "closes on Escape and returns focus to the Trigger"           |

The keys inside the grid (arrows, `Home`, `End`, `PageUp`, `PageDown`) are the [WeekCalendar](week-calendar)'s.

## Accessibility

| Part     | Sets                                                                                                     | So that                                                                    |
| -------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Trigger  | `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls`; `aria-labelledby` the Field label and itself | the button says what it opens, what it is for and which week is chosen     |
| Trigger  | `aria-disabled` while `readOnly`; the Field's validity as `data-valid` or `data-invalid`                 | a read only picker does not open, and says so                              |
| Value    | the week's short text, or the placeholder with `data-placeholder`                                        | the trigger always has a visible name                                      |
| Popup    | `role="dialog"` named "Choose week" (or your `aria-label`); `aria-modal` only with `modal`               | a screen reader announces the dialog on open                               |
| Calendar | the WeekCalendar root, named by the popup's label, with no hidden input and no part in the Field         | the calendar is read by the dialog's name and the form gets the value once |
| Close    | a button, "Close"                                                                                        | a touch screen reader can leave a popup it cannot Escape                   |

- Non-modal by default: Tab leaves the popup and goes on after the trigger, and no focus is trapped. `modal` makes the page inert and wraps Tab.
- Focus moves to a week on open and returns to the trigger on close.
- Texts: `labels` overrides the placeholder, the popup's name, Close and the value's pattern together with the calendar's texts.

## Focus order

1. The Trigger is one tab stop. Nothing takes focus on mount.
2. Opening moves focus into the popup, to a week of the grid; the calendar's buttons and Close come in DOM order around it.
3. Choosing a week or closing returns focus to the trigger.

## Or something else

| Component                            | Pick it when                                            |
| ------------------------------------ | ------------------------------------------------------- |
| [WeekCalendar](week-calendar)        | the week calendar is always visible, inline on the page |
| [DatePicker](date-picker)            | the value is one date, typed or picked                  |
| [DateRangePicker](date-range-picker) | the value is any span of days                           |

## Examples

| Example | How                                                                                                                                                |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`  | A picker in a Field in `en-US`: the trigger shows "Choose week" until a week is chosen in the popup, then the week and its dates.                  |
| `form`  | Inside Field and Form with `required`, `min` and `max`: the weeks outside the bounds are disabled and the first day submits as `leave=2026-11-22`. |

## Coming from @base-ui/react

WeekPicker takes Popover's Positioner, so decision 91 applies (`BREAKING.md`, and [Popover](popover)'s section): a Positioner written without its Portal renders in place in the browser's top layer instead of throwing "<WeekPicker.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<WeekPicker.Root>
  <WeekPicker.Trigger>Open</WeekPicker.Trigger>
  <WeekPicker.Positioner>
    <WeekPicker.Popup>…</WeekPicker.Popup>
  </WeekPicker.Positioner>
</WeekPicker.Root>
```

In Angular, drop the `ng-template` of the Portal and keep the Positioner where it is.

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.

## Animation

The popup animates like a Popover's: style `data-starting-style` and `data-ending-style` on the Popup, and `data-popup-open` on the Trigger. `data-placeholder` on the Trigger and the Value styles the empty state.
