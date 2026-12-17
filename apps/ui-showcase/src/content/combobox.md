# Combobox

## Intro

An input combined with a list of predefined items to select. Typing filters the list; the value is always one of the items, or several with `multiple`.

A combobox that saves to a server takes `valueChangeAction`: an async function called after `onValueChange` with the new value and the same details, plus a `signal`. While its promise is pending, the combobox shows the new value and the Input and Trigger get `data-pending`. When it resolves, the value is kept; when it rejects or throws, the combobox shows the last confirmed value again and `onActionError` is called with the reason (without it, the browser's reportError gets it). A change made while one is pending waits for it, and a later change replaces the waiting one. `details.cancel()` in `onValueChange` stops the action. A controlled combobox shows its `value` prop again once nothing is pending, so update your state inside the action. In React the action runs inside a Transition (startTransition).

## Pattern

Combobox with a listbox popup

## Keyboard

| Keys                                              | Does                                                               | Part    | Test                                                                                                                   |
| ------------------------------------------------- | ------------------------------------------------------------------ | ------- | ---------------------------------------------------------------------------------------------------------------------- |
| `ArrowDown`, `ArrowUp`                            | Opens the list and highlights the first or the last item           | Input   | `src/combobox/root/ComboboxRoot.test.tsx` "focuses first item on ArrowDown and last item on ArrowUp"                   |
| `ArrowDown`, `ArrowUp`                            | Moves the highlight and wraps at the ends while `loopFocus` is on  | List    | `src/combobox/root/ComboboxRoot.test.tsx` "loops focus from last to first item with ArrowDown by default"              |
| `ArrowDown`, `ArrowUp`, `ArrowLeft`, `ArrowRight` | With `grid`, moves across rows and columns                         | Row     | `src/combobox/root/ComboboxRoot.test.tsx` "arrow keys navigate across rows and columns in grid mode"                   |
| `Enter`                                           | Selects the highlighted item                                       | Item    | `src/combobox/item/ComboboxItem.test.tsx` "Enter selects highlighted item"                                             |
| `Escape`                                          | Closes the list without changing the value                         | Input   | `src/combobox/root/ComboboxRoot.test.tsx` "Escape closes the popup without committing when nothing highlighted"        |
| `Escape`                                          | With the list closed and `multiple` on, clears the selected values | Input   | `src/combobox/input/ComboboxInput.test.tsx` "clears a closed multiple value on Escape and stops propagation"           |
| `Tab`                                             | Closes the list without changing the value and moves focus on      | Input   | `test/popupListConformanceTests.tsx` "closes on Tab without committing, and moves focus past the trigger"              |
| `Backspace`                                       | In an empty input, removes the last chip                           | Input   | `src/combobox/input/ComboboxInput.test.tsx` "removes the last rendered chip when pressing Backspace in an empty input" |
| `ArrowLeft`, `ArrowRight`                         | Moves between chips and back to the input                          | Chip    | `src/combobox/chip/ComboboxChip.test.tsx` "should handle keyboard navigation when enabled"                             |
| `Delete`                                          | Removes the focused chip                                           | Chip    | `src/combobox/chip/ComboboxChip.test.tsx` "handles Delete as a chip removal key"                                       |
| `ArrowDown`, `ArrowUp`                            | Opens the list from the trigger                                    | Trigger | `src/combobox/trigger/ComboboxTrigger.test.tsx` "opens popup when pressing ArrowDown or ArrowUp"                       |

## Accessibility

| Part    | Sets                                                                                             | So that                                                                  |
| ------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Input   | `role="combobox"`, `aria-expanded`, `aria-haspopup`, `aria-controls` to the list while open      | a screen reader says the input picks from a list and whether it is shown |
| Input   | `aria-autocomplete`, `aria-activedescendant` to the highlighted item                             | the highlight is read while focus stays in the input                     |
| Trigger | `aria-haspopup` (`"listbox"`, or `"dialog"` when the input is inside the popup), `aria-expanded` | the button says what it opens                                            |
| List    | `role="listbox"` (`role="grid"` with `grid`), `aria-multiselectable` with `multiple`             | the items are announced as options, and whether several can be chosen    |
| Item    | `role="option"` (`role="gridcell"` in a Row), `aria-selected`                                    | each item is read with its selected state                                |
| Row     | `role="row"`                                                                                     | grid rows are announced as rows                                          |
| Chips   | `role="toolbar"`                                                                                 | the chips are one group the arrow keys move through                      |
| Group   | `aria-labelledby` to its GroupLabel                                                              | a group of items is read with its heading                                |
| Status  | `role="status"`, `aria-live="polite"`                                                            | loading and result counts are announced without moving focus             |
| Empty   | `role="status"`, `aria-live="polite"`                                                            | "no results" is announced as it appears                                  |
| Icon    | `aria-hidden="true"`                                                                             | the decorative icon is not read                                          |

- Pending sets no `aria-busy` and announces nothing, and a pending combobox stays focusable and operable.
- A rejected action rolls the combobox back, which a screen reader reads as a plain value change or not at all. Describe the failure in text (WCAG 3.3.1) that assistive technology reads without moving focus (WCAG 4.1.3): render it in the Field's error, or call `announce(text, 'assertive')` from [Live Announcer](live-announcer) in `onActionError`. A visible "Saving…" or "Saved" is yours to announce politely.

## Focus order

1. Input is the tab stop; arrow keys move a highlight in the list, not focus.
2. Trigger, Clear and ChipRemove are not tab stops while the input is outside the popup; chips are reached with `ArrowLeft` from the input.
3. With the input inside the popup, Trigger is the tab stop and opening moves focus to the input.
4. `Tab` closes the list and moves on.

## Or something else

Pick by whether the text is free and how long the list is.

| Component                    | Pick it when                                                           |
| ---------------------------- | ---------------------------------------------------------------------- |
| [Autocomplete](autocomplete) | the text is free and the items are only suggestions                    |
| [Select](select)             | the list is short enough to scan without typing, and there is no input |
| [Menu](menu)                 | the items are actions, not values                                      |

## Examples

| Example              | How                                                                        |
| -------------------- | -------------------------------------------------------------------------- |
| `hero`               | Typing filters a list of fruits; picking one sets the value.               |
| `create-items`       | `createItems` derives each item's value and label when the app stores ids. |
| `multiple`           | `multiple` keeps several values, shown as chips in the input.              |
| `input-inside-popup` | The input sits in the popup; Label names the trigger that opens it.        |
| `grouped`            | Group and GroupLabel add headings inside the popup.                        |
| `async-single`       | Items load from a remote source as the person types.                       |
| `async-multiple`     | Remote items with `multiple`; chosen items stay in the list.               |
| `virtualized`        | A virtualization library renders only the visible items of a long list.    |

## Coming from @base-ui/react

Decision 91 (`BREAKING.md`): a Positioner written without its Portal renders where it is written and opens in the browser's top layer, above `overflow`, transforms and every `z-index`. In `@base-ui/react` the same markup throws "<Combobox.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<Combobox.Root items={items}>
  <Combobox.Input />
  <Combobox.Positioner>
    <Combobox.Popup>
      <Combobox.List>…</Combobox.List>
    </Combobox.Popup>
  </Combobox.Positioner>
</Combobox.Root>
```

In Angular, drop the `ng-template` of the Portal and keep the Positioner where it is.

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.
- An inline list (`<Combobox.Root inline>` with its List and no Positioner) is unchanged: it renders where it is written, never in the top layer.

## Animation

```css
.Popup {
  transform-origin: var(--transform-origin);
}

@media (prefers-reduced-motion: no-preference) {
  .Popup {
    transition:
      opacity 100ms,
      transform 100ms;
  }
}

.Popup[data-starting-style],
.Popup[data-ending-style] {
  opacity: 0;
  transform: scale(0.98);
}
```

With reduced motion there is no transition, and the list opens and closes at once: Base UI waits only for animations that run.
