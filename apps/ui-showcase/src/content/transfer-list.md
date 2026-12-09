# TransferList

## Intro

Two lists side by side: the items the user can pick from, and the items they picked. `Root` holds every item in `items` and the chosen ones in `value`, so the chosen list is the value, in the order the user set. `Source` and `Target` are the two sides; each has a `Label` that names its `List`, an optional `Filter` and an `Empty` shown while the list shows nothing. Each `List` renders its side's items from a function child, one `Item` per item, with `ItemText` and `ItemIndicator` as in a listbox.

`Action` is the button that moves items: `action="moveToTarget"` and `action="moveToSource"` move the selection, the move-all pair moves every shown item, and with `reorderable` the `action="moveUp"` and `action="moveDown"` buttons move the selected chosen items one place. An `Action` that has nothing to move is `aria-disabled` and keeps focus. An icon-only `Action` takes its name from `labels`, with the other list's name in it. `actionsRef.move` does what a press would, from a menu or a shortcut of the app.

`value`, `defaultValue` and `onValueChange` hold the chosen items; the event details say which `action` moved which `items`, `from` and `to` which side, and `eventDetails.cancel()` keeps everything as it was. Each `List` has its own `selection`, `defaultSelection` and `onSelectionChange`. Object items need `itemToStringLabel` for their text and `itemToStringValue` for the form; `isItemEqualToValue` compares them and `isItemDisabled` keeps an item where it is. `allowDrag` lets the user drag items between the lists and, with `reorderable`, to a place in the chosen list.

Inside a Field the `Root` is its control, named by the Field label. It submits one `name` entry per chosen item, in the chosen order; `required` blocks a submit while nothing is chosen and moves focus to the available list. A form reset brings back `defaultValue`, the default selections and the default queries.

## Pattern

A `role="group"` that holds two multiselectable listboxes (`role="listbox"`) and the buttons that move options between them, with every move announced in a polite status region

## Keyboard

| Keys                           | Does                                                                                   | Part   | Test                                                                                                                                          |
| ------------------------------ | -------------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `Space`                        | Selects or clears the focused item                                                     | Item   | `../behavior-tests/src/transfer-list/TransferList.test.tsx` "toggles the focused Item with Space"                                             |
| `Shift+ArrowDown`              | Extends the selection from the last selected item                                      | Item   | `../behavior-tests/src/transfer-list/TransferList.test.tsx` "extends the selection from the anchor with Shift+ArrowDown"                      |
| `Control+A`, `Meta+A`          | Selects every shown, enabled item of the list; again clears it                         | List   | `../behavior-tests/src/transfer-list/TransferList.test.tsx` "selects every enabled Item with Ctrl+A"                                          |
| `Enter`                        | Moves the selected items, or the focused one, to the other list; never submits a form  | Item   | `../behavior-tests/src/transfer-list/TransferList.test.tsx` "moves the two selected Items to Chosen with Enter, appended in items order"      |
| `Delete`, `Backspace`          | In the chosen list, moves the selected items, or the focused one, back                 | Item   | `../behavior-tests/src/transfer-list/TransferList.test.tsx` "moves an Item back with Delete in Chosen and prevents the key"                   |
| `Alt+ArrowUp`, `Alt+ArrowDown` | With `reorderable`, moves the selected chosen items one place; focus stays on the item | Item   | `../behavior-tests/src/transfer-list/TransferList.test.tsx` "moves the focused Item one place with Alt+ArrowDown and keeps focus on it"       |
| `ArrowDown`                    | In a filter, moves focus to the first shown item                                       | Filter | `../behavior-tests/src/transfer-list/TransferList.test.tsx` "moves focus from the Filter to the first shown Item with ArrowDown"              |
| `Escape`                       | In a filter with a query, clears it                                                    | Filter | `../behavior-tests/src/transfer-list/TransferList.test.tsx` "clears a non-empty Filter with Escape, reason input-clear, and prevents the key" |
| `Enter`, `Space`               | On a button, presses it; focus stays on the button                                     | Action | `../behavior-tests/src/transfer-list/TransferList.test.tsx` "presses an Action with Enter and with Space, reason trigger-press"               |
| `Escape`                       | During a drag, cancels it and says so                                                  | Item   | `../behavior-tests/src/transfer-list/TransferList.test.tsx` "cancels with Escape, says "Move canceled" and returns focus to the dragged Item" |

## Accessibility

| Part   | Sets                                                                                                                             | So that                                                            |
| ------ | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Root   | `role="group"`, named by the Field label, a Fieldset legend, or the app's `aria-labelledby` or `aria-label`; `aria-disabled`     | the two lists and their buttons are said as one question           |
| Root   | a `role="status"` region as its last child, polite and atomic                                                                    | each move is said once: "Sunroof moved to Chosen"                  |
| List   | `role="listbox"` with `aria-multiselectable`, named by its `Label` through `aria-labelledby`; on the chosen list `aria-required` | each list is said with its name and its rule                       |
| List   | `tabindex="0"` and `aria-describedby` its `Empty` while it shows no item                                                         | focus has a place after "move all", and the empty list says why    |
| Item   | `role="option"` with `aria-selected` on every option, `aria-disabled` from `isItemDisabled`                                      | the selected and the not selected options are both said            |
| Filter | `type="search"` with `aria-controls` its list and no `name`; the app gives its `aria-label` or a label                           | the filter is named and is never form data                         |
| Action | `aria-disabled` while it has nothing to move, never `disabled`; `aria-keyshortcuts` on the move buttons                          | focus stays on the button after a press, and its keys are declared |

- The status region also says the filter result once the query settles, and "Move canceled" when a drag is canceled.
- Every move has a keyboard and a button path besides drag and double click (WCAG 2.1.1, 2.5.7).
- Server rendering: both lists, the `Empty` and the disabled buttons come from the data, so nothing flashes before hydration.
- Screen readers: how VoiceOver, NVDA and JAWS say an empty focused listbox and `aria-keyshortcuts` has not been tested by hand.

## Focus order

1. Each list is one tab stop: its first selected item, else the item focused last, else the first enabled one; an empty list is a tab stop of its own.
2. A key move keeps focus in the list, on the next item that stays, else the one before it, else the empty list.
3. A button press keeps focus on the button. Nothing takes focus on mount or on a form reset; an invalid submit focuses the available list.

## Or something else

| Component                       | Pick it when                                             |
| ------------------------------- | -------------------------------------------------------- |
| [Listbox](listbox)              | one list with several selected options is enough         |
| [Combobox](combobox)            | the user types to find a few choices out of many         |
| [CheckboxGroup](checkbox-group) | the choices are few and their order does not matter      |
| [TagsInput](tags-input)         | the user types the values, which are short and free-form |

## Examples

| Example      | How                                                                                                                   |
| ------------ | --------------------------------------------------------------------------------------------------------------------- |
| `hero`       | Car upgrades with Add and Remove, two icon buttons that move all, and an empty chosen list.                           |
| `filter`     | Office cities with a filter above each list; the move-all buttons take the shown cities only.                         |
| `reorder`    | Table columns whose shown order the user sets with Up and Down, Alt and the arrow keys, or drag and drop.             |
| `controlled` | Reviewer objects held by the app, one disabled, moved everyone at once through `actionsRef` and cleared from outside. |
| `form`       | Required pizza toppings in a Field, submitted in the chosen order and brought back by a reset.                        |

## Animation

```css
.Item[data-dragging] {
  opacity: 0.5;
}
.Item[data-drop-target='before'] {
  box-shadow: inset 0 2px 0 currentColor;
}
.Item[data-drop-target='after'] {
  box-shadow: inset 0 -2px 0 currentColor;
}
.List[data-drop-target] {
  outline: 2px dashed currentColor;
}
```

Nothing animates on its own. While a drag lasts the dragged items have `data-dragging`, the `Root` has `data-dragging`, and the place a drop would go has `data-drop-target`: `before` or `after` on a chosen item with `reorderable`, or the list itself when the drop appends. Both are gone once the drag ends, so a style keyed on them needs no cleanup.
