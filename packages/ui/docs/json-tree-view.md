# JSON Tree View

A read-only tree of one value that came from JSON: objects and arrays open and close, and each primitive shows its type.

## Usage

Give `JsonTreeView` the `value` and a function child of the node (Vue: the default slot; Svelte: the `children` snippet; Angular: an `ng-template` with `uiJsonTreeViewItemTemplate` and `let-node`) that renders a `JsonTreeViewItem` with that `node`. An item holds a `JsonTreeViewItemContent` row, with a `JsonTreeViewItemToggle` (pass `keepMounted` so a primitive keeps its place), a `JsonTreeViewKey`, a `JsonTreeViewValue` and a `JsonTreeViewCount`, then a `JsonTreeViewGroup` that renders its members with the same function. `defaultExpandedDepth` opens the first levels, `query` marks matches in `<mark>`, and `copyable` copies the focused value. Name the tree with `aria-label`. The keys, the search, the copy, large values and the announcements come from the headless [JSON Tree View](/docs/json-tree-view).

## Examples

| Example | Shows                                                                                    |
| ------- | ---------------------------------------------------------------------------------------- |
| Default | A profile: two levels open, each type in its own hue, a count on every object and array. |

## Notes

Rows follow [Tree](/ui/components/tree)'s, in a monospace face, indented by the row's `--tree-item-level`, with a hover fill, a ring inside the focused item and a chevron that turns down while open (and mirrors right to left). Each value type has a hue that is at least 4.5:1 against the page in light and dark, and the type is also in the text itself: strings carry quotes, `null` and `undefined` are italic, a circular reference is underlined and an object or array shows `{…}` with its count, so colour never carries it alone. Matches of `query` are highlighted with a fill and keep their text colour, and in forced colors they use the system's mark colors. The Group opens and closes with a height transition that `prefers-reduced-motion` turns off. This item takes Base UI's component ID as its slug and one name per part. In Angular the Group is a component, which a host directive cannot be, so `uiJsonTreeViewGroup` wraps the headless one in an element with no box of its own.
