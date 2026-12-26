# Popover

A floating panel anchored to its trigger, for content the reader opens on click.

## Usage

`Popover` holds `PopoverTrigger` and `PopoverContent`; `PopoverHeader`, `PopoverTitle` and `PopoverDescription` give the content a heading. The content brings its own portal and positioner in React, Vue, Svelte and Solid, and takes `side`, `sideOffset`, `align` and `alignOffset` (`bottom` and `center` by default); in Angular the template writes `hamurPopoverPortal` itself. Positioning, focus and outside clicks come from the headless [Popover](/docs/popover).

Pass `positionerProps` to `PopoverContent` to set the anchor, collision boundary, padding or sticky positioning. For example, use `{ collisionPadding: 12, sticky: true }` to leave space at the edge.

Place `<PopoverClose>Done</PopoverClose>` inside `PopoverContent` to dismiss the popup.

## Examples

| Example | Shows                                             |
| ------- | ------------------------------------------------- |
| Default | A title, a description and four dimension fields. |
