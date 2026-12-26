# Dropdown Menu

A menu of actions or options that a button opens.

## Usage

`DropdownMenu` holds `DropdownMenuTrigger` and `DropdownMenuContent`; inside, `DropdownMenuItem`s grouped with `DropdownMenuGroup` and `DropdownMenuLabel`, split by `DropdownMenuSeparator`, with `DropdownMenuShortcut` for a key hint. `DropdownMenuCheckboxItem` toggles, `DropdownMenuRadioGroup` with `DropdownMenuRadioItem`s picks one, and `DropdownMenuSub` with `DropdownMenuSubTrigger` and `DropdownMenuSubContent` nests a menu. An item takes `inset` to line up with the checked ones and `variant="destructive"`. The content takes `side`, `align` and their offsets. In Angular the template writes `uiDropdownMenuPortal` around each content. Keyboard, typeahead and focus come from the headless [Menu](/docs/menu).

Pass `positionerProps` to `DropdownMenuContent` to set the anchor, collision boundary, padding or sticky positioning. For example, use `{ collisionPadding: 12, sticky: true }` to leave space at the edge.

Use `<DropdownMenuLinkItem href="/settings">Settings</DropdownMenuLinkItem>` for a destination.

For search, wrap `DropdownMenu` in `DropdownMenuFilterProvider`. In the content, place `<DropdownMenuInput aria-label="Filter actions" />` and `<DropdownMenuClear>Clear</DropdownMenuClear>` before a `DropdownMenuList` of items and follow it with `<DropdownMenuEmpty>No results</DropdownMenuEmpty>`.

## Examples

| Example     | Shows                                                 |
| ----------- | ----------------------------------------------------- |
| Default     | An account menu with labels, shortcuts and a submenu. |
| Checkboxes  | Three checkbox items, one ticked and one disabled.    |
| Radio Group | Three radio items for the panel's position.           |
