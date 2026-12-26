# Hover Card

A card that previews what is behind a link when the reader hovers it.

## Usage

`HoverCard` holds `HoverCardTrigger` and `HoverCardContent`; the content brings its own portal and positioner and takes `side` (`bottom` by default), `sideOffset`, `align` and `alignOffset`. In Angular the template writes `hamurPreviewCardPortal` itself. It is the headless [Preview Card](/docs/preview-card): the trigger's `delay` and `closeDelay` set how long the pointer rests before it opens and after it leaves. The card is for sighted pointer users: what it shows should also be reachable through the link.

Pass `positionerProps` to `HoverCardContent` to set the anchor, collision boundary, padding or sticky positioning. For example, use `{ collisionPadding: 12, sticky: true }` to leave space at the edge.

## Examples

| Example | Shows                                          |
| ------- | ---------------------------------------------- |
| Default | A link that previews a profile with an avatar. |
