# Repeater

Add, reorder and remove rows in a form.

## Usage

Give `Repeater` a `createItem` function that returns a fresh item with a stable ID. Render a `RepeaterItem` for each row in `RepeaterList`. Put `RepeaterHandle`, `RepeaterMoveButton` and `RepeaterRemove` in the item. Keep `RepeaterAdd` and `RepeaterUndo` outside the list. See the headless [Repeater](/docs/repeater) for the full API.

## Examples

| Example | Shows                                        |
| ------- | -------------------------------------------- |
| Default | Edit a list of stops and change their order. |
