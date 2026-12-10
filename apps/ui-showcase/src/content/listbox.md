# Listbox

## Intro

An always visible list of options where one value is selected, or several with `multiple`. The arrow keys move focus without selecting; Enter, Space or a click selects.

## Pattern

Listbox with roving focus

## Keyboard

| Keys                                  | Does                                                                                             | Part | Test                                                                                                                                |
| ------------------------------------- | ------------------------------------------------------------------------------------------------ | ---- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `ArrowDown`, `ArrowUp`, `Home`, `End` | Moves focus between the options without selecting (`ArrowRight` and `ArrowLeft` when horizontal) | Root | `../behavior-tests/src/listbox/Listbox.test.tsx` "moves focus with ArrowDown, ArrowUp, Home and End"                                |
| `PageDown`, `PageUp`                  | Moves focus ten options and stops at the ends                                                    | Root | `../behavior-tests/src/listbox/Listbox.test.tsx` "moves ten items with PageDown and PageUp, clamps at the ends and does not select" |
| Characters                            | Moves focus to the next option whose text starts with what was typed, without selecting          | Root | `../behavior-tests/src/listbox/Listbox.test.tsx` "moves focus to the item whose text starts with the typed characters"              |
| `Enter`, `Space`                      | Selects the focused option; with `multiple`, toggles it                                          | Item | `../behavior-tests/src/listbox/Listbox.test.tsx` "selects the focused item on $key"                                                 |
| `Shift+ArrowDown`, `Shift+ArrowUp`    | With `multiple`, extends the selection from the last pressed option                              | Root | `../behavior-tests/src/listbox/Listbox.test.tsx` "extends the selection with Shift+ArrowDown and shrinks it with Shift+ArrowUp"     |
| `Shift+Home`, `Shift+End`             | With `multiple`, extends the selection to the first or last option                               | Root | `../behavior-tests/src/listbox/Listbox.test.tsx` "extends to the first and last item with Shift+Home and Shift+End"                 |
| `Shift+Space`                         | With `multiple`, selects the range from the last pressed option to the focused one               | Root | `../behavior-tests/src/listbox/Listbox.test.tsx` "selects the range from the anchor to the focused item with Shift+Space"           |
| `Control+A`, `Meta+A`                 | With `multiple`, selects every enabled option, or clears them when all are selected              | Root | `../behavior-tests/src/listbox/Listbox.test.tsx` "selects every enabled item with $modifier+A"                                      |

## Accessibility

| Part       | Sets                                                                         | So that                                                               |
| ---------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Root       | `role="listbox"`, `aria-multiselectable` with `multiple`, `aria-orientation` | the options are read as one list, and whether several can be chosen   |
| Root       | `aria-disabled`, `aria-readonly`, `aria-required`                            | the list is read with its constraints; name it with `aria-labelledby` |
| Item       | `role="option"`, `aria-selected`, `aria-disabled`                            | each option is read with its selected and disabled state              |
| Group      | `role="group"`, `aria-labelledby` to its GroupLabel                          | grouped options are read under their heading                          |
| GroupLabel | `aria-hidden="true"`                                                         | the heading is read once, as the group's name                         |
| Separator  | `role="presentation"`                                                        | the divider is not read; only options and groups may sit in a listbox |

## Focus order

1. The listbox is one tab stop: the first selected option, else the first enabled one.
2. Arrow keys, `Home`, `End`, `PageUp` and `PageDown` move focus between options and skip disabled ones; with `loopFocus` the arrows wrap at the ends. With `virtualized`, these keys work on `items`, not on the rows that are mounted.
3. `Tab` leaves the listbox.

## Or something else

Pick by whether the list should stay on the page.

| Component                       | Pick it when                                           |
| ------------------------------- | ------------------------------------------------------ |
| [Select](select)                | the options should stay hidden behind a button         |
| [Combobox](combobox)            | the list is long enough that filtering by typing helps |
| [CheckboxGroup](checkbox-group) | a few independent choices sit inside a form            |
| [RadioGroup](radio-group)       | a few options should read as separate controls         |

## Examples

| Example          | How                                                                                                                                                                          |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`           | Six fruits, one disabled; the selected one shows a check, and the list is labelled by `aria-labelledby`.                                                                     |
| `multiple`       | `multiple` keeps several values; the selected toppings are listed below.                                                                                                     |
| `grouped`        | Group and GroupLabel add headings, and a Separator divides the groups.                                                                                                       |
| `controlled`     | `value` and `onValueChange` keep the value in state; a button sets it from outside, and the readout shows the last `details.reason` (`pointer` or `keyboard`).               |
| `horizontal`     | `orientation="horizontal"` makes a size picker that the left and right arrow keys move through; in a right-to-left layout they are mirrored.                                 |
| `disabled`       | `disabled` on Root takes the whole list out of the tab order; `disabled` on an Item keeps it out of focus, ranges and typeahead.                                             |
| `read-only`      | `readOnly` keeps the preselected value: focus and typeahead still move, presses do nothing.                                                                                  |
| `disallow-empty` | `disallowEmptySelection` only has an effect with `multiple`: it keeps the last selected option from being released. A single listbox never deselects, like a native `<select>`.                                    |
| `empty`          | Empty shows "No results" while there are no items, and the root gets `data-empty`; a button adds and removes the items.                                                      |
| `form`           | Inside Field and Form: `name` comes from the Field, `required` blocks the submit until a size is chosen, and the multiple listbox submits `toppings=cheese&toppings=olives`. |
| `object-values`  | Items hold objects: `isItemEqualToValue` matches the value by id, and `itemToStringValue` gives the id the form submits.                                                     |
| `highlight`      | `highlightedValue` and `onHighlightChange` report the option that holds focus, and `null` once focus leaves.                                                                 |
| `virtualized`    | 1,000 options, of which only the rows near the scroll position render; `items` and `virtualized` make Home, End, PageUp, PageDown, looping, typeahead and ranges work on all of them, and `onItemHighlighted` scrolls the target into view. |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .ItemIndicator {
    transition:
      opacity 100ms,
      transform 100ms;
  }
}

.ItemIndicator[data-starting-style],
.ItemIndicator[data-ending-style] {
  opacity: 0;
  transform: scale(0.8);
}
```

With reduced motion there is no transition, and the check appears and goes at once: Base UI waits only for animations that run.
