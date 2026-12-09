# Cascader

## Intro

A button that opens a hierarchy as columns side by side, one column per level, to pick an item deep in it, such as a city under its country and continent. The `Trigger` is a combobox that opens the popup; inside it, `Columns` is one tree whose first `Column` holds the top items and each further `Column` the children of the item highlighted in the column before. Moving the highlight moves this open path, so only the columns along it are in the page. `Value` shows the chosen item as its path, joined by `separator` (" / " by default), and `Icon` the chevron; `Label` names the `Trigger`.

Give the data with `items`, `getItemChildren` and `itemToStringLabel`: an array of children makes a parent, `undefined` a leaf and `null` a parent whose children are not loaded yet, which `loadChildren` fetches when it is highlighted, announcing the load in the status region. By default only leaves are chosen; `allowParentSelection` or `isItemSelectable` lets a parent be chosen too. With `multiple` the popup stays open after each choice, and `cascade` checks a parent with its descendants, marks a partly checked one mixed and, with `cascadeValue`, reports every checked item, the topmost ones or the leaves. `Clear` empties the value.

An `Input` in the popup searches every level: the columns give way to one `Column` of the selectable items whose path matches, each shown as its path, focus stays in the `Input` and the arrow keys move a highlight shown with `aria-activedescendant`. `filter` replaces the default match (a locale-aware, case and diacritic insensitive "contains" on the path), and `Empty` shows when nothing matches. Without `Trigger` and `Popup`, `Columns` is the control itself, in the page, named by `Label`. In a [Field](field) the `Trigger` takes its label and the root its name, `required` and errors.

## Pattern

Select-only combobox that opens a tree view laid out in columns

## Keyboard

| Keys                                     | Does                                                                     | Part    | Test                                                                                                                            |
| ---------------------------------------- | ------------------------------------------------------------------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space`, `ArrowDown`, `ArrowUp` | Opens the popup on the chosen item with its path open                    | Trigger | `../behavior-tests/src/cascader/Cascader.test.tsx` "$name opens on the selected item with its path open"                        |
| `ArrowDown`, `ArrowUp`                   | Moves within the column; the next column follows the highlight           | Item    | `../behavior-tests/src/cascader/Cascader.test.tsx` "Down and Up move within the column, stop at its ends and change no value"   |
| `Home`, `End`                            | Moves to the first or last item of the column                            | Item    | `../behavior-tests/src/cascader/Cascader.test.tsx` "Home and End move to the first and the last item of the column"             |
| `ArrowRight`                             | Enters the first child of a parent                                       | Item    | `../behavior-tests/src/cascader/Cascader.test.tsx` "Right on a parent focuses its first enabled child"                          |
| `ArrowLeft`                              | Goes back to the parent; the deeper columns close                        | Item    | `../behavior-tests/src/cascader/Cascader.test.tsx` "Left focuses the parent item and the deeper columns close"                  |
| `Enter`, `Space`                         | Chooses a leaf, closes the popup and returns focus to the `Trigger`      | Item    | `../behavior-tests/src/cascader/Cascader.test.tsx` "$name on a leaf selects it, closes, focuses the Trigger and shows the path" |
| `Space` with `multiple`                  | Checks or unchecks the item and keeps the popup open                     | Item    | `../behavior-tests/src/cascader/Cascader.test.tsx` "Space toggles a selectable leaf, reports arrays and keeps the popup open"   |
| Characters                               | Move to the next item of the column whose text starts with them          | Item    | `../behavior-tests/src/cascader/Cascader.test.tsx` "typing "k" in the second column focuses Korea"                              |
| `Escape`                                 | Closes the popup and returns focus to the `Trigger`                      | Popup   | `../behavior-tests/src/cascader/Cascader.test.tsx` "Escape closes the popup with reason escape-key and focuses the Trigger"     |
| `Tab`                                    | Closes the popup and chooses nothing                                     | Popup   | `../behavior-tests/src/cascader/Cascader.test.tsx` "$name closes the popup with reason focus-out and chooses nothing"           |
| `ArrowDown`, `ArrowUp` in the `Input`    | Moves the highlight through the results while focus stays in the `Input` | Input   | `../behavior-tests/src/cascader/Cascader.test.tsx` "Home, End, Up and Down move the highlight through the results"              |
| `Enter` in the `Input`                   | Chooses the highlighted result, closes the popup and clears the search   | Input   | `../behavior-tests/src/cascader/Cascader.test.tsx` "Enter selects the highlighted result, closes and clears the query"          |
| `Escape` in the `Input`                  | Clears the search first, then closes the popup                           | Input   | `../behavior-tests/src/cascader/Cascader.test.tsx` "Escape clears the query first, with reason input-clear, then closes"        |

## Accessibility

| Part     | Sets                                                                                                                                                    | So that                                                              |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Trigger  | `role="combobox"`, `aria-haspopup="tree"`, `aria-expanded` and, while open, `aria-controls`; labelled by `Label`                                        | the button says it opens a tree, and whether it is open              |
| Icon     | `aria-hidden`                                                                                                                                           | the chevron is for sight                                             |
| Columns  | `role="tree"`, named by `Label` or `aria-label`, with `aria-multiselectable` under `multiple`                                                           | the columns are read as one tree, not as several lists               |
| Column   | `role="group"` for each column after the first, owned by the item it shows the children of                                                              | a screen reader hears each column as the children of its parent      |
| Item     | `role="treeitem"`, `aria-level`, `aria-setsize`, `aria-posinset`, `aria-expanded` on a parent, and `aria-selected` or, under `multiple`, `aria-checked` | each item says where it is in the hierarchy and whether it is chosen |
| ItemIcon | `aria-hidden`                                                                                                                                           | the chevron of a parent is for sight; `aria-expanded` says it        |
| Input    | `aria-controls` the results and `aria-activedescendant` the highlighted one                                                                             | a screen reader follows the highlight while focus stays in the text  |
| Status   | a polite `role="status"` region                                                                                                                         | a load of children, its failure and an empty result are announced    |
| Clear    | a `button` named "Clear" when it has no content, or by its text or `aria-label`                                                                         | the value is emptied from the keyboard                               |

- Popup: modal by default, so the rest of the page is inert while it is open, and focus returns to the `Trigger` when it closes.
- Value: `Value` names the chosen item with its whole path from `itemToStringLabel`, also when the popup was never opened; with `multiple` it joins the paths.
- Open path: only the columns along the highlighted path are in the page, and going back to a parent closes the deeper ones, so the tree never shows more than one branch per level.
- Target size: the examples draw the trigger 40 CSS px high, rows 32 px high and the clear button 32 by 32 px, above the 24 by 24 of WCAG 2.5.8.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read a tree laid out in columns, and `aria-activedescendant` into its results, has not been tested by hand.
- Server rendering: the trigger and the value's text are rendered on the server; the popup mounts on the client when it opens, and inline columns render on the server.

## Focus order

1. The `Trigger` is the Tab stop, then `Clear` when there is one. Nothing takes focus on mount.
2. Opening moves focus to the chosen item with its path open, or the first item; with an `Input`, to the `Input`.
3. Choosing a leaf or `Escape` returns focus to the `Trigger`; `Tab` closes the popup.
4. Inline, the `Columns` are one Tab stop, on the highlighted item.

## Or something else

| Component                  | Pick it when                                                          |
| -------------------------- | --------------------------------------------------------------------- |
| [Tree Select](tree-select) | the hierarchy reads better as one indented tree that opens in place   |
| [Select](select)           | the options are a flat list, perhaps grouped under headings           |
| [Combobox](combobox)       | the options are a flat list long enough that typing to filter helps   |
| [Tree](tree)               | the hierarchy should stay on the page as one tree rather than columns |

## Examples

| Example    | How                                                                                                                                                                                   |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`     | A location picker: a continent opens its countries in the next column and a country its cities; choosing a city closes the popup and the trigger shows its path, which Clear empties. |
| `multiple` | `multiple` with `cascade` and `cascadeValue="parents"`: checking Europe checks its countries and reports one value, unchecking one of them leaves Europe mixed.                       |
| `search`   | An `Input` at the top of the popup: typing swaps the columns for one column of the matching cities shown with their paths, and "No cities found" shows when nothing matches.          |
| `lazy`     | Inline columns whose children come from `loadChildren`: a highlighted region shows its column loading, then its offices.                                                              |

## Coming from @base-ui/react

Cascader takes Popover's Positioner, so decision 91 applies (`BREAKING.md`, and [Popover](popover)'s section): a Positioner written without its Portal renders in place in the browser's top layer instead of throwing "<Cascader.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<Cascader.Root>
  <Cascader.Trigger>
    <Cascader.Value />
  </Cascader.Trigger>
  <Cascader.Positioner>
    <Cascader.Popup>…</Cascader.Popup>
  </Cascader.Positioner>
</Cascader.Root>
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

The popup fades and scales from the trigger; a column appears and goes as the highlight moves, with no transition. With reduced motion it opens and closes at once, since Base UI waits only for animations that run.
