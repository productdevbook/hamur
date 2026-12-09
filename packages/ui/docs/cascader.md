# Cascader

A button that opens columns of a hierarchy in a popup, one column per level, to pick one or more items.

## Usage

Put a `CascaderLabel`, a `CascaderTrigger` (with a `CascaderValue` inside; the chevron comes with it) and an optional `CascaderClear` in `Cascader`, then `CascaderPortal` > `CascaderPositioner` > `CascaderPopup` around an optional `CascaderInput`, the `CascaderColumns` and `CascaderEmpty`. `CascaderColumns` renders a `CascaderColumn` for each column it hands over, and each column a `CascaderItem` for each of its items, with `CascaderItemText`, `CascaderItemIndicator` and `CascaderItemIcon` inside. Without the popup, `CascaderColumns` is the control itself, named by the Label. The open path, the keys, the search, the selection, the lazy loading and the form value come from the headless [Cascader](/docs/cascader).

## Examples

| Example | Shows                                                  |
| ------- | ------------------------------------------------------ |
| Default | A location picker whose value shows the path it chose. |

## Notes

The trigger, the Clear, the popup and the Input are [Tree Select](/ui/components/tree-select)'s; the popup grows with its columns, from the trigger's width up to the room left on screen. Each column scrolls on its own and the rows are the [Listbox](/ui/components/listbox)'s, with the items on the open path tinted. A parent ends in a chevron, which turns in right-to-left text, and the chosen leaf shows a check; with several values the indicator is a checkbox at the row's start. A column that is loading its children pulses, and an item whose children failed to load is drawn in the destructive color. This item takes Base UI's component ID as its slug and one name per Base UI part.
