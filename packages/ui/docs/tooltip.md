# Tooltip

A short label that appears when the reader hovers or focuses an element.

## Usage

`Tooltip` holds `TooltipTrigger` and `TooltipContent`; the content brings its own portal, positioner and arrow, and takes `side` (`top` by default), `sideOffset`, `align` and `alignOffset`. Wrap a group of tooltips in `TooltipProvider` so that moving from one trigger to the next opens the next at once; its `delay` is 0 by default. In Angular the template writes `hamurTooltipPortal` itself. Delays, the hover and focus logic and the accessible name come from the headless [Tooltip](/docs/tooltip). A tooltip is not reached by touch, so keep what it says available elsewhere.

Pass `positionerProps` to `TooltipContent` to set the anchor, collision boundary, padding or sticky positioning. For example, use `{ collisionPadding: 12, sticky: true }` to leave space at the edge.

## Examples

| Example | Shows                                  |
| ------- | -------------------------------------- |
| Default | A button with its tooltip above.       |
| Side    | One tooltip on each of the four sides. |
