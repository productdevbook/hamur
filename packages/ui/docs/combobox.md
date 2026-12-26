# Combobox

An input that filters a list as the reader types and picks from it.

## Usage

Pass the items to `Combobox`; `ComboboxInput` filters, `ComboboxContent` holds `ComboboxList` with a `ComboboxItem` per item and `ComboboxEmpty` for no match. For multiple selection, set `multiple` on `Combobox`. Inside `ComboboxChips`, render one `ComboboxChip` per selected value followed by `ComboboxChipsInput` in place of `ComboboxInput`. Filtering and keyboard are the headless Combobox's.

Set `triggerLabel` on `ComboboxInput` to translate the “Show options” button.

## Examples

| Example | Shows               |
| ------- | ------------------- |
| Default | A framework picker. |
