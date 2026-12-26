# Context Menu

A menu that opens at the pointer on a right click, or on a long press by touch.

## Usage

`ContextMenuTrigger` is the area that opens it; `ContextMenuContent` holds the same items as a Dropdown Menu, with the `ContextMenu` prefix: `ContextMenuItem`, `ContextMenuCheckboxItem`, `ContextMenuRadioGroup` and `ContextMenuRadioItem`, `ContextMenuLabel`, `ContextMenuSeparator`, `ContextMenuShortcut` and `ContextMenuSub` with its trigger and content. An item takes `inset` and `variant="destructive"`. In Angular the template writes `uiContextMenuPortal` around each content. Opening at the pointer, the keyboard and focus come from the headless [Context Menu](/docs/context-menu).

Pass `positionerProps` to `ContextMenuContent` to set the anchor, collision boundary, padding or sticky positioning. For example, use `{ collisionPadding: 12, sticky: true }` to leave space at the edge.

Inside the content, use `<ContextMenuLinkItem href="/settings">Settings</ContextMenuLinkItem>` for a destination.

## Examples

| Example | Shows                                                                |
| ------- | -------------------------------------------------------------------- |
| Default | A dashed area with items, a submenu, checkbox items and radio items. |
