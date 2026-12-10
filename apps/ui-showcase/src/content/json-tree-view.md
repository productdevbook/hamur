# JsonTreeView

## Intro

A read-only tree of one value that came from JSON: objects and arrays open and close, and every other value shows its type. `Root` takes the `value`, and its function child renders one row per node: an `Item` holds the row (`ItemContent`, with an `ItemToggle`, a `Key`, a `Value` and a `Count`) and, for an object or an array, a `Group` that renders its members with the same function. The members of the value are the top level; the value itself has no row, so the name the app gives the `Root` names it.

Strings, numbers, booleans, null, undefined, big integers and dates are leaves, written the way JSON writes them: a string with its quotes, so `"42"` and `42` differ in the text and in the description a screen reader adds. A value that is already one of the node's ancestors shows as a circular reference instead of looping. The `Item`, `Key`, `Value` and `Count` carry `data-type`, so syntax colours are CSS and nothing else.

The containers up to `defaultExpandedDepth` start open, or `defaultExpanded` and the controlled `expanded` hold their ids, which are JSON Pointers (`/address/geo`); a new `value` of the same shape keeps the same containers open. `getJsonTreeViewContainerIds` returns the ids to pass to `expanded` for an "expand all" button, and an empty list closes everything. `sortKeys` sorts object keys; arrays keep their order. Ctrl or Cmd with C copies the focused item (a string raw, anything else as JSON), `getCopyText` changes the text and `onItemCopy` hears the result; `onHighlightChange` hands the app the focused node, which is all a toolbar needs to copy a value or its path (`getJsonTreeViewCopyText` and `formatJsonTreeViewPath`).

`query` searches: only the matches and the containers that hold them stay, they open for the search, the matched text is wrapped in `mark`, and `queryTarget` limits it to keys or values. `onMatchCountChange` hears the number of matches once the typing pauses, and the count is announced as well. `Root` shows a message from `labels` when nothing matches.

Large values: an array of more than `rangeThreshold` members (100) shows ranges of its members, such as `[0…99]`, that open like containers; set it to Infinity to turn ranges off. Opening every container of a large value mounts every row and can take seconds, so open ranges or use `virtualized`: the rows become a flat list of which only the visible ones are in the page, in a `Root` the app gives a height and `overflow: auto`. No prop takes JSON text, the app parses it; a `JSON.parse` reviver that reads `context.source` can keep a number too large for a double exact by returning a big integer.

## Pattern

Tree view with roving focus, read only: the items open and close, and nothing is selected or edited

## Keyboard

| Keys                      | Does                                                                                          | Part | Test                                                                                                                                                  |
| ------------------------- | --------------------------------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ArrowDown`, `ArrowUp`    | Moves focus to the next or previous visible item                                              | Root | `../behavior-tests/src/json-tree-view/JsonTreeView.test.tsx` "follows the arrow keys"                                                                 |
| `ArrowRight`, `ArrowLeft` | Opens a closed container, then moves to its first member; moves to the parent, then closes it | Item | `../behavior-tests/src/json-tree-view/JsonTreeView.test.tsx` "moves to the first member with Right on an open container, and to the parent with Left" |
| `End`                     | Moves focus to the last visible item and scrolls it in, also in a virtualized tree            | Root | `../behavior-tests/src/json-tree-view/JsonTreeView.test.tsx` "scrolls the last row into view with End"                                                |
| `*`                       | Opens every closed container among the focused item's siblings                                | Root | `../behavior-tests/src/json-tree-view/JsonTreeView.test.tsx` "opens every sibling container with *"                                                   |
| Characters                | Moves focus to the next visible item whose key starts with what was typed                     | Root | `../behavior-tests/src/json-tree-view/JsonTreeView.test.tsx` "typing "ad" moves to address"                                                           |
| `Control+C`, `Meta+C`     | Copies the focused item and says so; nothing happens while text inside the tree is selected   | Item | `../behavior-tests/src/json-tree-view/JsonTreeView.test.tsx` "writes within the keydown and prevents its default before it leaves the tree"           |

## Accessibility

| Part       | Sets                                                                                                                 | So that                                                                                                      |
| ---------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Root       | `role="tree"`, `aria-orientation`, `aria-keyshortcuts` for the copy keys; named by `aria-label` or `aria-labelledby` | the value is read as one widget with its name; a development build warns without one                         |
| Root       | one polite `role="status"` region next to the tree, and after it a hidden element with one description per type      | "Copied", "Copy failed", the match count and "No matches" are announced, and the types have text to point at |
| Item       | `role="treeitem"` with `aria-level`, `aria-posinset` and `aria-setsize`, from the data when virtualized              | each item says where it is, also when its siblings are not mounted                                           |
| Item       | `aria-expanded` on containers only; no `aria-selected` or `aria-checked`, since nothing is selectable                | the state is read with the item, and a leaf says nothing about opening                                       |
| Item       | named by its `ItemContent`, not by the text of its `Group`; `aria-describedby` points at the description of its type | an open object is read as "address", not as every key inside it, and `"42"` is "string" where 42 is "number" |
| Group      | `role="group"` inside an open container                                                                              | the members belong to their parent                                                                           |
| ItemToggle | `aria-hidden`, never focusable                                                                                       | the chevron is for sight; the item's state says it                                                           |
| Key        | a `bdi` element, the matched text in `mark`                                                                          | a key in a right-to-left script keeps its direction inside the row                                           |
| Value      | a `bdi` element, the matched text in `mark`; nothing for a range                                                     | a value keeps its direction too, and the match is shown without changing the text                            |
| Count      | text such as "3 keys" or "2 items"; nothing for a leaf or an empty container                                         | the size of a container is read after its name                                                               |

- Focus: one Tab stop on the focused item, else the first; it stays on the last focused item when focus leaves, so the toolbar of the toolbar example still knows which item it copies.
- Target size: the examples draw rows 28 CSS px high and the chevron in a 20 by 20 box; the press anywhere on a container's row opens it, so the box is not the only target (WCAG 2.5.8).
- Copy has no pointer path inside the tree, because a button inside a `treeitem` cannot be reached by the tree's keys; a toolbar outside it, fed by `onHighlightChange`, gives the pointer one (WCAG 2.1.1).
- Colour is never the only carrier of a type: the quotes, the words and the description say it too (WCAG 1.4.1).
- Screen readers: the roles and states are those of the WAI-ARIA tree view pattern; how VoiceOver, NVDA and JAWS read the type descriptions, the count and the "Copied" announcement has not been tested by hand.
- Server rendering: the open containers, the levels and positions, the descriptions and the empty status region are rendered on the server from the value.

## Focus order

1. The tree is one Tab stop: the focused item, or the first one. Nothing takes focus on mount.
2. Inside, the arrow keys, `End` and typeahead move focus; `Tab` leaves the tree from any item, and coming back returns to the last focused item.
3. Closing the parent of the focused item moves focus to that parent.

## Or something else

| Component                  | Pick it when                                                                 |
| -------------------------- | ---------------------------------------------------------------------------- |
| [Tree](tree)               | the items are the app's own, with their own rows, selection or drag and drop |
| [Clipboard](clipboard)     | a button copies one text, such as a command or a link                        |
| [Virtualizer](virtualizer) | the long list is not a tree and its rows are windowed by hand                |

## Examples

| Example       | How                                                                                                                                    |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`        | A profile: the containers two levels deep open, a chevron on each, and the keys, strings, numbers, booleans and null in their colours. |
| `toolbar`     | Expand all and Collapse all through `getJsonTreeViewContainerIds`, and Copy value and Copy path for the focused item.                  |
| `search`      | A search field over keys and values, and the number of matches from `onMatchCountChange`.                                              |
| `controlled`  | `expanded` held by the app: buttons open the address, close everything or reset, and the open ids are listed.                          |
| `large`       | An array of 1,250 records shown as 13 ranges of up to 100 members, each opened on its own.                                             |
| `virtualized` | 5,000 records as a flat list with `virtualized`: only the rows in view are in the page.                                                |
| `types`       | One value of each type, a big integer and a date among them, and a reference back to the whole value.                                  |

## Animation

```css
.ItemToggle svg {
  transition: rotate 150ms;
}
.ItemToggle[data-expanded] svg {
  rotate: 90deg;
}

.ItemContent {
  padding-inline-start: calc((var(--tree-item-level) - 1) * 16px);
}

.Value[data-type='string'] {
  color: green;
}
.Value[data-type='number'] {
  color: orange;
}
.Value[data-type='null'] {
  font-style: italic;
}
```

The chevron turns as a container opens, the row indents by the item's level, and the value takes its colour from its type; nothing needs a script.
