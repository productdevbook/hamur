# Tree

## Intro

A hierarchy of items whose parents open and close, such as a file explorer or a table of contents. Each `Item` holds its row (`ItemContent`) and, for a parent, a `Group` of its children, so the markup nests as the data does. The arrow keys move through the visible rows, open a parent and step into it, and close it and step back out; a press or `Enter` selects. Focus moves from row to row with one Tab stop for the whole tree.

The value is one item, or an array with `multiple`. With `cascade` the rows become checkboxes: checking a parent checks every enabled descendant, a parent shows checked, unchecked or mixed, and `cascadeValue` picks what the value holds (`all`, `parents` or `leaves`). `expanded` or `defaultExpanded` hold the open items. An `Item` that holds a `Group` is a parent already, so a folder inside a folder needs no `expandable`; an `Item` with `expandable` and no `Group` yet is loaded by `loadChildren` on its first open; the row is busy meanwhile, and one that loads no children becomes a leaf. With `allowMove` rows move by dragging or with `Control+X` and `Control+V`; `canMove` refuses a move and `onItemMove` hands the app the move to apply to its data. For thousands of rows, `items` and `getItemChildren` give the whole tree as data and `virtualized` lets the app render only the rows in view, each with its `index`.

`ItemToggle` draws the chevron of a parent and `ItemIndicator` the check, both hidden from assistive technology. Items carry `data-expanded`, `data-selected`, `data-checked`, `data-indeterminate`, `data-highlighted`, `data-leaf`, `data-level`, `data-loading` and, while a move hovers them, `data-drop-target` (`before`, `after` or `inside`); `ItemContent` repeats them and sets the CSS variable --tree-item-level for the indent, and `Group` sets --tree-group-height for the open and close animation. In a [Field](field) the tree takes its label, its description, its errors and `required`, and a form submits the value under `name`.

## Pattern

Tree view with roving focus

## Keyboard

| Keys                               | Does                                                                                          | Part | Test                                                                                                                                                                                                          |
| ---------------------------------- | --------------------------------------------------------------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ArrowDown`, `ArrowUp`             | Moves focus to the next or previous visible item, past the children of closed parents         | Root | `../behavior-tests/src/tree/Tree.test.tsx` "moves through the visible items with Down and Up, disabled items included, past the children of closed parents"                                                   |
| `ArrowRight`, `ArrowLeft`          | Opens a closed parent, then moves to its first child; moves to the parent, then closes it     | Item | `../behavior-tests/src/tree/Tree.test.tsx` "Right on a closed parent expands it and keeps focus; Right again focuses its first child; Left on that child focuses the parent; Left on the parent collapses it" |
| `Home`, `End`                      | Moves focus to the first item, or the last visible one                                        | Root | `../behavior-tests/src/tree/Tree.test.tsx` "Home focuses the first item, and End focuses the last visible item without expanding a closed one"                                                                |
| `PageDown`, `PageUp`               | Moves focus ten visible items and stops at the ends                                           | Root | `../behavior-tests/src/tree/Tree.test.tsx` "moves ten visible items with PageDown and PageUp, clamps at the ends and does not select"                                                                         |
| `*`                                | Opens every closed sibling of the focused item                                                | Root | `../behavior-tests/src/tree/Tree.test.tsx` "* expands every closed sibling and keeps focus, in one onExpandedChange, and the status reads "3 items expanded""                                                 |
| Characters                         | Moves focus to the next visible item whose text starts with what was typed                    | Root | `../behavior-tests/src/tree/Tree.test.tsx` "typing "re" focuses "Reports""                                                                                                                                    |
| `Enter`, `Space`                   | Selects the focused item; with `multiple`, toggles it                                         | Item | `../behavior-tests/src/tree/Tree.test.tsx` "Enter selects in single mode and the navigation keys never change the selection"                                                                                  |
| `Shift+ArrowDown`, `Shift+ArrowUp` | With `multiple`, extends the selection from the anchor                                        | Root | `../behavior-tests/src/tree/Tree.test.tsx` "Shift+Down twice then Shift+Up once leaves two items selected"                                                                                                    |
| `Control+A`, `Meta+A`              | With `multiple`, selects the visible enabled items, or clears them when all are selected      | Root | `../behavior-tests/src/tree/Tree.test.tsx` "$modifier+A selects the visible enabled items only, and announces it"                                                                                             |
| `Control+X`, `Control+V`           | With `allowMove`, takes the item and puts it into the focused parent, or after a focused leaf | Item | `../behavior-tests/src/tree/Tree.test.tsx` "Ctrl/Cmd+X, Down, Ctrl/Cmd+V moves the item into the focused parent with reason keyboard"                                                                         |
| `Escape`                           | Cancels a move in progress                                                                    | Root | `../behavior-tests/src/tree/Tree.test.tsx` "Escape cancels a keyboard move and announces it"                                                                                                                  |
| `Tab`                              | Leaves the tree from any item                                                                 | Root | `../behavior-tests/src/tree/Tree.test.tsx` "Tab leaves the tree from any item"                                                                                                                                |

## Accessibility

| Part          | Sets                                                                                                                                                                                                     | So that                                                                                                                                                                    |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Root          | `role="tree"`, `aria-orientation`, `aria-multiselectable` with `multiple`, `aria-required` and `aria-disabled`, never `aria-activedescendant`; named by `aria-label`, `aria-labelledby` or `Field.Label` | the tree is read as one widget with its name; a development build warns without one                                                                                        |
| Item          | `role="treeitem"` with `aria-level`, `aria-posinset` and `aria-setsize`, from the data when virtualized                                                                                                  | each item says where it is, also when its siblings are not mounted                                                                                                         |
| Item          | `aria-expanded` on a parent only, `aria-selected` on a selectable item, `aria-checked` (`true`, `false`, `mixed`) instead with `cascade`                                                                 | the state is read with the item; a leaf says nothing about opening                                                                                                         |
| Item          | named by its `ItemContent`, not by the text of its `Group`                                                                                                                                               | an open folder is read as "src", not as every file inside it                                                                                                               |
| Item          | `aria-busy` while `loadChildren` runs, `aria-current="page"` with `active`, `aria-disabled` on a disabled item and its descendants                                                                       | loading, the current page and disabled branches are read; a disabled item keeps focus                                                                                      |
| Group         | `role="group"` inside its item                                                                                                                                                                           | the children belong to their parent                                                                                                                                        |
| ItemToggle    | `aria-hidden`, never focusable                                                                                                                                                                           | the chevron is for sight; the item's state says it                                                                                                                         |
| ItemIndicator | `aria-hidden`, never focusable                                                                                                                                                                           | the check is for sight; the item's state says it                                                                                                                           |
| Root          | one polite `role="status"` region next to the tree, always mounted                                                                                                                                       | "Reports loaded, 2 items", "Reports is empty", a load error, `*`, `Control+A` and moves are announced; expanding and selecting are silent unless `labels` sets their texts |

- Focus: one Tab stop on the active item, else the selected one, else the first; it moves to the parent when its branch closes, to a sibling when its item is removed, and to the right row once a virtualized row mounts (`onItemHighlighted` scrolls it in first).
- Moves: a drag is a pointer gesture; `Control+X` and `Control+V` move the same items from the keyboard (WCAG 2.5.7), and `data-drop-target` draws where they land. A move into a moved item's own subtree or onto a disabled item is refused before `canMove` is asked.
- Target size: the examples draw rows 32 CSS px high and the chevron in a 24 by 24 box, the minimum of WCAG 2.5.8; a press anywhere on a parent's row opens it too.
- Screen readers: the roles and states are those of the WAI-ARIA tree view pattern; how VoiceOver, NVDA, JAWS and TalkBack read a virtualized tree and the move announcements has not been tested by hand.
- Server rendering: the open branches, the levels and positions, the hidden inputs of the value and the empty status region are rendered on the server.

## Focus order

1. The tree is one Tab stop: the active item, or the selected one, or the first enabled item. Nothing takes focus on mount; with the selected item inside a closed parent, that parent takes the stop.
2. Inside, the arrow keys, `Home`, `End`, the page keys and typeahead move focus; `Tab` leaves the tree from any item, and coming back returns to the last focused item.
3. Closing the parent of the focused item moves focus to that parent; removing the focused item moves it to the next sibling, else the previous one.
4. A required, empty tree in a [Form](form) gets focus on submit, on its Tab stop item.

## Or something else

| Component                          | Pick it when                                                            |
| ---------------------------------- | ----------------------------------------------------------------------- |
| [Accordion](accordion)             | a few sections open and close, each with content rather than more items |
| [Listbox](listbox)                 | the options are a flat list, perhaps grouped under headings             |
| [Menu](menu)                       | the items are actions, and nested ones open as submenus                 |
| [Navigation Menu](navigation-menu) | the items are site links shown in a bar                                 |

## Examples

| Example       | How                                                                                                                                                         |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`        | A file explorer: `src` open, `index.ts` selected, and the rows indented by level with a chevron that turns as a folder opens.                               |
| `checkbox`    | `multiple` and `cascade`: Mozzarella starts checked, so Cheese is mixed; checking a group checks its toppings, and the checked values are listed below.     |
| `lazy`        | `loadChildren` fetches each folder's files on its first open; the chevron pulses while it loads, and the empty Drafts turns into a leaf.                    |
| `move`        | `allowMove`: drag a row, or `Control+X` and `Control+V`; `canMove` keeps the folders at the top level and `onItemMove` applies the move to the app's lists. |
| `virtualized` | 50 folders of 20 files as data, `virtualized`, with about 30 rows mounted; `Home`, `End` and the page keys reach rows that are not mounted.                 |

## Animation

```css
.Group {
  height: var(--tree-group-height);
  overflow: hidden;
}

@media (prefers-reduced-motion: no-preference) {
  .Group {
    transition: height 150ms ease-out;
  }
  .ItemToggle svg {
    transition: rotate 150ms;
  }
}

.Group[data-starting-style],
.Group[data-ending-style] {
  height: 0;
}

.ItemToggle[data-expanded] svg {
  rotate: 90deg;
}
```

The Group opens from 0 to its height and closes back; with reduced motion it opens and closes at once, since Base UI waits only for animations that run.
