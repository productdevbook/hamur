# Combobox

An input that filters a list as the reader types and picks from it.

## Usage

Pass the items to `Combobox`; `ComboboxInput` filters, `ComboboxContent` holds `ComboboxList` with a `ComboboxItem` per item and `ComboboxEmpty` for no match. For multiple selection, set `multiple` on `Combobox`. Inside `ComboboxChips`, render one `ComboboxChip` per selected value followed by `ComboboxChipsInput` in place of `ComboboxInput`. Filtering and keyboard are the headless Combobox's.

Set `triggerLabel` on `ComboboxInput` to translate the “Show options” button.

Pass `positionerProps` to `ComboboxContent` to set the anchor, collision boundary, padding or sticky positioning. For example, use `{ collisionPadding: 12, sticky: true }` to leave space at the edge.

Inside `Combobox`, put `<ComboboxTriggerLabel>Fruit</ComboboxTriggerLabel>` before `ComboboxTrigger` to name the button. Use `ComboboxLabel` for option groups. For an editable input, use a native label or `FieldLabel` on the input itself.

Keep `<ComboboxStatus>{message}</ComboboxStatus>` mounted beside the list for loading and result counts. In a grid, wrap each row of `ComboboxItem` elements in `ComboboxRow`.

## Examples

| Example | Shows               |
| ------- | ------------------- |
| Default | A framework picker. |
