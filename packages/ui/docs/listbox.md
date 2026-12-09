# Listbox

A list of options that is always on the page, with one or many selected, moved through with the arrow keys.

## Usage

Put one `ListboxItem` per option inside `Listbox`, each holding a `ListboxItemText` and, to mark what is selected, a `ListboxItemIndicator`. `ListboxGroup` with its `ListboxGroupLabel` heads a set of options, `ListboxSeparator` divides sets, and `ListboxEmpty` shows while there are none. Give the listbox a name with `aria-label`, `aria-labelledby` or a `FieldLabel`. The keys, the typeahead, the ranges, the form value and virtualization come from the headless [Listbox](/docs/listbox).

## Examples

| Example  | Shows                                                                         |
| -------- | ----------------------------------------------------------------------------- |
| Default  | Two groups of produce with a separator, one option selected and one disabled. |
| Multiple | Toppings with a checkbox's box in each option, two selected.                  |

## Notes

The box is [Input](/ui/components/input)'s and the options are [Select](/ui/components/select)'s items: the focused option is filled with the accent color and ringed inside its edges, and the selected one takes a tinted ground with a check at its end. In a `multiple` listbox the indicator is a [Checkbox](/ui/components/checkbox)'s box; pass `keepMounted` so an unchecked box stays. Set a height with `class` and the options scroll. This item takes Base UI's component ID as its slug and one name per Base UI part.
