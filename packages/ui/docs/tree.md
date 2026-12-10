# Tree

A hierarchy of rows that open and close, with a chevron per parent, one or many selected items, and checkboxes that cascade.

## Usage

Put one `TreeItem` per node inside `Tree`: its row is a `TreeItemContent` with a `TreeItemToggle` (a chevron that turns down while the item is open), an optional `TreeItemIndicator` and a `TreeItemText`, and a parent holds its children in a `TreeGroup` after the row. Each level indents its row by one step, read from the row's `--tree-item-level`. `TreeEmpty` shows while the tree has no items. The keys, the selection, the cascade, lazy loading, moving items and the form value come from the headless [Tree](/docs/tree).

## Examples

| Example | Shows                                                       |
| ------- | ----------------------------------------------------------- |
| Default | A file explorer: folders that open and close, one selected. |

## Notes

The focused row takes a ring inside its edges and the selected row a tinted ground. In a `multiple` tree the indicator is a [Checkbox](/ui/components/checkbox)'s box, checked, empty or showing a dash while only some of a parent's children are checked; pass `keepMounted` so an unchecked box stays. While an item is dragged over another, a line before or after it, or a ring around it, shows where it will land. This item takes Base UI's component ID as its slug and one name per Base UI part.
