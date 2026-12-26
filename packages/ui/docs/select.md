# Select

A button that opens a list to pick one value from.

## Usage

`SelectTrigger` shows `SelectValue`; `SelectContent` holds `SelectItem`s, grouped with `SelectGroup` and `SelectLabel`. Positioning, typeahead and keyboard are the headless Select's.

Pass `positionerProps` to `SelectContent` to set the anchor, collision boundary, padding or sticky positioning. For example, use `{ collisionPadding: 12, sticky: true }` to leave space at the edge.

Inside `Select`, put `<SelectTriggerLabel>Fruit</SelectTriggerLabel>` before `SelectTrigger` to name the button. Use `SelectLabel` for option groups.

## Examples

| Example | Shows             |
| ------- | ----------------- |
| Default | A list of fruits. |
