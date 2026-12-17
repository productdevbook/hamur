# Select

## Intro

A common form control for choosing a predefined value in a dropdown. By default the popup opens over the trigger so the selected item lines up with the value; typing jumps to an item.

A select that saves to a server takes `valueChangeAction`: an async function called after `onValueChange` with the new value and the same details, plus a `signal`. While its promise is pending, the select shows the new value and the Trigger, Value and Icon get `data-pending`. When it resolves, the value is kept; when it rejects or throws, the select shows the last confirmed value again and `onActionError` is called with the reason (without it, the browser's reportError gets it). A change made while one is pending waits for it, and a later change replaces the waiting one. `details.cancel()` in `onValueChange` stops the action. A controlled select shows its `value` prop again once nothing is pending, so update your state inside the action. In React the action runs inside a Transition (startTransition).

## Pattern

Select-only combobox with a listbox popup

## Keyboard

| Keys                          | Does                                                                               | Part    | Test                                                                                                       |
| ----------------------------- | ---------------------------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------- |
| `ArrowDown`, `Enter`, `Space` | Opens the popup                                                                    | Trigger | `src/select/root/SelectRoot.test.tsx` "opens the popup with $name"                                         |
| Characters                    | On the closed trigger, selects the next item whose text starts with what was typed | Trigger | `src/select/root/SelectRoot.test.tsx` "commits typeahead on a closed trigger when items are provided"      |
| `ArrowDown`, `ArrowUp`        | Moves the highlight one item at a time and stops at the ends                       | List    | `test/popupListConformanceTests.tsx` "moves the highlight one item at a time with the arrow keys"          |
| `Home`, `End`                 | Moves the highlight to the first or last item                                      | List    | `test/popupListConformanceTests.tsx` "moves the highlight to the last and first items with End and Home"   |
| Characters                    | In the open popup, highlights the next item whose text starts with what was typed  | List    | `src/select/root/SelectRoot.test.tsx` "moves the highlight with typeahead while the popup is open"         |
| `Enter`                       | Selects the highlighted item and closes the popup                                  | Item    | `src/select/item/SelectItem.test.tsx` "should select item when Enter key is pressed"                       |
| `Escape`                      | Closes the popup without changing the value and keeps focus on the trigger         | Popup   | `test/popupListConformanceTests.tsx` "closes on Escape without committing, and keeps focus on the trigger" |
| `Tab`                         | Closes the popup without changing the value and moves on                           | Popup   | `test/popupListConformanceTests.tsx` "closes on Tab without committing, and moves focus past the trigger"  |

## Accessibility

| Part            | Sets                                                                           | So that                                                                  |
| --------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Trigger         | `role="combobox"`, `aria-haspopup="listbox"`, `aria-expanded`, `aria-controls` | a screen reader says the button picks from a list and whether it is open |
| Trigger         | `aria-labelledby` to Label, `aria-readonly`, `aria-required`                   | the control is read with its name and constraints                        |
| List            | `role="listbox"`, `aria-multiselectable` with `multiple`                       | the items are announced as options, and whether several can be chosen    |
| Item            | `role="option"`, `aria-selected`                                               | each option is read with its selected state                              |
| Group           | `role="group"`, `aria-labelledby` to its GroupLabel                            | grouped options are read under their heading                             |
| Icon            | `aria-hidden="true"`                                                           | the decorative chevron is not read                                       |
| ScrollUpArrow   | `aria-hidden="true"`                                                           | the scroll arrows are pointer aids only                                  |
| ScrollDownArrow | `aria-hidden="true"`                                                           | the scroll arrows are pointer aids only                                  |
| Backdrop        | `role="presentation"`                                                          | the overlay is not read                                                  |

- Pending sets no `aria-busy` and announces nothing, and a pending select stays focusable and operable.
- A rejected action rolls the select back, which a screen reader reads as a plain value change or not at all. Describe the failure in text (WCAG 3.3.1) that assistive technology reads without moving focus (WCAG 4.1.3): render it in the Field's error, or call `announce(text, 'assertive')` from [Live Announcer](live-announcer) in `onActionError`. A visible "Saving…" or "Saved" is yours to announce politely.

## Focus order

1. Trigger is the tab stop.
2. Opening moves focus to the selected item; arrow keys move it.
3. `Escape` returns focus to Trigger; `Tab` closes the popup and moves on.

## Or something else

Pick by the number of options and whether the person types.

| Component                 | Pick it when                                            |
| ------------------------- | ------------------------------------------------------- |
| [Combobox](combobox)      | the list is long enough that filtering by typing helps  |
| [RadioGroup](radio-group) | a few options fit on the page and should all be visible |
| [Menu](menu)              | the items are actions, not a value                      |

## Examples

| Example         | How                                                                             |
| --------------- | ------------------------------------------------------------------------------- |
| `hero`          | A trigger shows the chosen fruit; the popup lines the selected item up with it. |
| `multiple`      | `multiple` keeps several values.                                                |
| `object-values` | Items use objects as values; Value renders the chosen object's label.           |
| `grouped`       | Group and GroupLabel add headings inside the popup.                             |

## Coming from @base-ui/react

Decision 91 (`BREAKING.md`): a Positioner written without its Portal renders where it is written and opens in the browser's top layer, above `overflow`, transforms and every `z-index`. In `@base-ui/react` the same markup throws "<Select.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<Select.Root>
  <Select.Trigger>
    <Select.Value />
  </Select.Trigger>
  <Select.Positioner>
    <Select.Popup>
      <Select.Item value="a">A</Select.Item>
    </Select.Popup>
  </Select.Positioner>
</Select.Root>
```

In Angular, drop the `ng-template` of the Portal and keep the Positioner where it is.

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.
- `alignItemWithTrigger` places the selected item over the trigger in place as it does with a Portal; the popover box reset is written in that mode too.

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

.Popup[data-side='none'] {
  transition: none;
}
```

With reduced motion there is no transition, and the popup opens and closes at once: Base UI waits only for animations that run.
