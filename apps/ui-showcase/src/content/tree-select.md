# TreeSelect

## Intro

A button that opens a tree of options in a popup and shows the one picked, such as a folder or a category picker. The `Trigger` is a combobox that opens the popup; inside it, `Tree` works as [Tree](tree) does: the arrow keys move through the visible rows and open and close parents, and `Enter` or a press picks an item, closes the popup and returns focus to the `Trigger`. `Value` shows the picked item's text, also when it sits inside a closed branch, and `Icon` the chevron.

The value is one item, or an array with `multiple`; then the popup stays open after each pick, `Value` joins the labels, and `cascade` checks a parent's whole branch as in a Tree. Give the whole tree as data with `items`, `getItemChildren` and `itemToStringLabel` so `Value` can name an item while the popup, and so the tree, is not mounted. `Clear` empties the value. `loadChildren`, `expanded` and `virtualized` work as in a Tree.

An `Input` in the popup filters the tree: focus stays in the `Input`, the arrow keys move a highlight shown with `aria-activedescendant`, the matches keep their ancestors and open the branches that hold them, and a match carries `data-match`. `filter` replaces the default match (a locale-aware, case and diacritic insensitive "contains"), or `filter={null}` leaves the items to the app. `Empty` shows only when nothing matches, and `Status` is a polite region for a count. The popup is `Portal` > `Positioner` > `Popup`, placed as a Popover's; in a [Field](field) the `Trigger` takes its label and the root its name, `required` and errors.

## Pattern

Select-only combobox that opens a tree view

## Keyboard

| Keys                                     | Does                                                                        | Part    | Test                                                                                                                                                   |
| ---------------------------------------- | --------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Enter`, `Space`, `ArrowDown`, `ArrowUp` | Opens the popup from the `Trigger`                                          | Trigger | `../behavior-tests/src/tree-select/TreeSelect.test.tsx` "opens with $name"                                                                             |
| Arrow keys, `Home`, `End`, characters    | Move through the tree and open and close parents, as in a Tree              | Tree    | `../behavior-tests/src/tree-select/TreeSelect.test.tsx` "runs the tree keyboard inside the popup"                                                      |
| `Enter`                                  | Picks the focused item, closes the popup and returns focus to the `Trigger` | Item    | `../behavior-tests/src/tree-select/TreeSelect.test.tsx` "Enter on an item selects it, closes the popup and returns focus to the trigger"               |
| `Enter`, `Space` with `multiple`         | Toggles the focused item and keeps the popup open                           | Item    | `../behavior-tests/src/tree-select/TreeSelect.test.tsx` "multiple stays open after a selection and reports arrays"                                     |
| `Escape`                                 | Closes the popup and returns focus to the `Trigger`                         | Popup   | `../behavior-tests/src/tree-select/TreeSelect.test.tsx` "Escape closes the popup and returns focus to the trigger"                                     |
| `Tab`                                    | Closes the popup                                                            | Popup   | `../behavior-tests/src/tree-select/TreeSelect.test.tsx` "Tab closes the popup"                                                                         |
| `ArrowDown`, `ArrowUp` in the `Input`    | Moves the highlight while focus stays in the `Input`                        | Input   | `../behavior-tests/src/tree-select/TreeSelect.test.tsx` "with an Input, focus stays in the input and aria-activedescendant names the highlighted item" |
| `Enter` in the `Input`                   | Picks the highlighted item and closes the popup                             | Input   | `../behavior-tests/src/tree-select/TreeSelect.test.tsx` "Enter selects the highlighted item and closes the popup"                                      |
| `ArrowLeft` in the `Input`               | Moves the caret, and at the start of the text closes the highlighted parent | Input   | `../behavior-tests/src/tree-select/TreeSelect.test.tsx` "Left inside the text moves the caret, and at its start collapses the highlighted parent"      |
| `ArrowRight` in the `Input`              | At the end of the text, opens the highlighted parent                        | Input   | `../behavior-tests/src/tree-select/TreeSelect.test.tsx` "Right at the end of the text expands the highlighted parent"                                  |
| Characters in the `Input`                | Type into it and filter the tree; no typeahead                              | Input   | `../behavior-tests/src/tree-select/TreeSelect.test.tsx` "printable characters type into the input and do no typeahead"                                 |

## Accessibility

| Part    | Sets                                                                                                                                        | So that                                                                       |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Trigger | `role="combobox"`, `aria-haspopup="tree"`, `aria-expanded` and, while open, `aria-controls`; labelled by `Field.Label` or `aria-labelledby` | the button says it opens a tree, and whether it is open                       |
| Icon    | `aria-hidden`                                                                                                                               | the chevron is for sight                                                      |
| Tree    | `role="tree"` with the roles and states of a [Tree](tree): `treeitem`, `aria-level`, `aria-expanded`, `aria-selected` or `aria-checked`     | the popup is read as the tree it is                                           |
| Input   | `aria-controls` the tree and `aria-activedescendant` the highlighted item                                                                   | a screen reader follows the highlight while focus stays in the text           |
| Item    | `data-match` on a row that matches the `Input`                                                                                              | the examples set it in bold, with the ancestors of the match in normal weight |
| Empty   | rendered only while nothing matches                                                                                                         | "No places found" is there exactly when it is true                            |
| Status  | a polite `role="status"` region                                                                                                             | a count or a hint is announced as the filter changes                          |
| Clear   | a `button` named "Clear" when it has no content, or by its text or `aria-label`                                                             | the value is emptied from the keyboard, with reason `clear-press`             |

- Popup: modal by default, so the rest of the page is inert while it is open, and focus returns to the `Trigger` when it closes; inside a modal [Dialog](dialog) the status region stays readable.
- Value: `Value` names the picked item from `itemToStringLabel`, or from the item's `label` prop, also when it is inside a closed branch or the popup was never opened; with `multiple` it joins the labels.
- Filtering: the matches keep their ancestors, which open; clearing the text restores the expansion from before. A branch that is not loaded is not loaded to filter it.
- Target size: the examples draw the trigger 40 CSS px high, rows 32 px high and the clear button 32 by 32 px, above the 24 by 24 of WCAG 2.5.8.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read a tree in a combobox popup, and `aria-activedescendant` into it, has not been tested by hand.
- Server rendering: the trigger and the value's text are rendered on the server; the popup mounts on the client when it opens.

## Focus order

1. The `Trigger` is the Tab stop, then `Clear` when there is one. Nothing takes focus on mount.
2. Opening moves focus to the selected item, its nearest visible ancestor, or the first item; with an `Input`, to the `Input`.
3. `Enter`, `Escape` or a pick returns focus to the `Trigger`; `Tab` closes the popup.
4. A required, empty tree select in a [Form](form) gets focus on submit, on its `Trigger`.

## Or something else

| Component            | Pick it when                                                        |
| -------------------- | ------------------------------------------------------------------- |
| [Select](select)     | the options are a flat list, perhaps grouped under headings         |
| [Combobox](combobox) | the options are a flat list long enough that typing to filter helps |
| [Tree](tree)         | the tree should stay on the page rather than open from a button     |

## Examples

| Example  | How                                                                                                                                                                                                                   |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`   | A folder picker: Documents opens on Work and Personal; the arrow keys or a press pick a folder, and the trigger names it.                                                                                             |
| `filter` | An `Input` at the top of the popup: typing keeps the matching cities with their countries, marks the matches in bold, and shows "No places found" when nothing matches.                                               |
| `form`   | `multiple`, `cascade` with `cascadeValue="leaves"` and `required` in a [Field](field) of a [Form](form): checking a region checks its countries, Save submits one `regions=` entry per country, and Clear empties it. |

## Coming from @base-ui/react

TreeSelect takes Popover's Positioner, so decision 91 applies (`BREAKING.md`, and [Popover](popover)'s section): a Positioner written without its Portal renders in place in the browser's top layer instead of throwing "<TreeSelect.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<TreeSelect.Root>
  <TreeSelect.Trigger>
    <TreeSelect.Value />
  </TreeSelect.Trigger>
  <TreeSelect.Positioner>
    <TreeSelect.Popup>…</TreeSelect.Popup>
  </TreeSelect.Positioner>
</TreeSelect.Root>
```

In Angular, drop the `ng-template` of the Portal and keep the Positioner where it is.

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.

## Animation

```css
.Popup {
  transform-origin: var(--transform-origin);
}

@media (prefers-reduced-motion: no-preference) {
  .Popup {
    transition:
      opacity 120ms,
      transform 120ms;
  }
}

.Popup[data-starting-style],
.Popup[data-ending-style] {
  opacity: 0;
  transform: scale(0.96);
}
```

The popup fades and scales from the trigger; the groups inside animate as a [Tree](tree)'s do. With reduced motion it opens and closes at once, since Base UI waits only for animations that run.
