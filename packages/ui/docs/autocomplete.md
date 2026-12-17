# Autocomplete

A text field that suggests values in a popup as the user types, and lets the text stay free: the input keeps what was typed, or the suggestion that was picked.

## Usage

Put an `AutocompleteInputGroup` holding an `AutocompleteInput`, an optional `AutocompleteClear` and an optional `AutocompleteTrigger` in `Autocomplete`, and `AutocompletePortal` > `AutocompletePositioner` > `AutocompletePopup` beside it. The Popup holds an `AutocompleteList` of `AutocompleteItem`s, with an optional `AutocompleteEmpty` for a query that matches nothing. `AutocompleteCollection` renders an Item for each matching entry of `items`, and `AutocompleteGroup` with an `AutocompleteGroupLabel` heads a group of them. `AutocompleteRow` lays Items out in a grid, and `AutocompleteStatus` announces the result count. `items`, `value`, `onValueChange`, `mode`, `filter` and the rest come from the headless [Autocomplete](/docs/autocomplete).

## Examples

| Example | Shows                                           |
| ------- | ----------------------------------------------- |
| Default | A tag search with a clear button and a chevron. |

## Notes

The Input Group is the [Input Group](/ui/components/input-group)'s and takes the focus ring when the Input is focused. The popup is the [Combobox](/ui/components/combobox)'s, as wide as the field, and shows its Empty part only while no Item matches. Unlike a Combobox, an Item carries no check mark: the field holds free text, not a selection. The Trigger and the Clear are ghost icon buttons with a visually hidden name, "Show suggestions" and "Clear". Arrow Down opens the popup and moves the highlight, Enter puts the highlighted Item in the field, and Escape closes the popup. Give the Input a label (WCAG 1.3.1, 4.1.2), as for any field. This item takes Base UI's component ID as its slug and one name per Base UI part.
