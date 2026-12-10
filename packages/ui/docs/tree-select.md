# Tree Select

A button that opens a tree in a popup to pick one or more items, with an optional filter.

## Usage

Put `TreeSelectTrigger` (with a `TreeSelectValue` inside; the chevron comes with it) and an optional `TreeSelectClear` in `TreeSelect`, then `TreeSelectPortal` > `TreeSelectPositioner` > `TreeSelectPopup` around an optional `TreeSelectInput`, the `TreeSelectTree` and `TreeSelectEmpty`. The tree's rows are the [Tree](/ui/components/tree)'s parts under this item's names: `TreeSelectItem`, `TreeSelectItemContent`, `TreeSelectItemToggle`, `TreeSelectItemIndicator`, `TreeSelectItemText` and `TreeSelectGroup`. The opening keys, the filter, the selection and the form value come from the headless [Tree Select](/docs/tree-select).

## Examples

| Example | Shows                                                       |
| ------- | ----------------------------------------------------------- |
| Default | A folder picker with a filter input and the selected label. |

## Notes

The trigger and the popup are [Select](/ui/components/select)'s, and Clear takes [Button](/ui/components/button)'s ghost variant with an X named "Clear". A row that matches the filter is drawn in a heavier weight. This item takes Base UI's component ID as its slug and one name per Base UI part.
