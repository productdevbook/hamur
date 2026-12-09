# Resizable

Panels side by side or stacked that the user resizes by dragging the line between them or with the keyboard.

## Usage

Put `ResizablePanel`s in a `ResizablePanelGroup` with a `ResizableHandle` between each pair. `orientation` is `horizontal` (the default) or `vertical`. A panel's `defaultSize`, `minSize` and `maxSize` take percent (`"25%"`) or pixels (`"200px"`), and a `collapsible` panel collapses when it is dragged small enough. Give each panel a `value`, its key in the group's size map, and an `aria-label`: the handle takes its name from the panel it resizes. `withHandle` draws a grip on the line. The keys, the collapse rules, the sizes in the group's `value` and the ARIA values come from the headless [Splitter](/docs/splitter).

## Examples

| Example | Shows                                                     |
| ------- | --------------------------------------------------------- |
| Default | A sidebar and a main panel, with the second split in two. |

## Notes

The props follow the headless Splitter, so they differ from shadcn's in these places:

- The group's sizes are `value`, `defaultValue` and `onValueChange(value, eventDetails)`, keyed by each panel's `value`, where shadcn has `defaultLayout` and `onLayoutChange(layout)` keyed by `id`. `onValueCommitted` is `onLayoutChanged`, and `actionsRef` replaces `groupRef` and `panelRef`. A panel has no `onResize`; read its size from the group's value.
- A number in `defaultSize`, `minSize` or `maxSize` is a percent; strings such as `"25%"` and `"200px"` work as in shadcn. `collapsedThreshold` is `collapseThreshold` and `groupResizeBehavior` is `resizeBehavior`.
- The group is a flex container on its axis and, in a vertical group, turns to a column through `data-orientation`.
- There is no `disableDoubleClick`: a double click on a handle collapses or restores its panel. There is no `resizePreviewMode`, `resizeTargetMinimumSize` or `disableCursor`.
- The handle's hit area grows to 24px under a coarse pointer, and each handle is named by its panel's `aria-label`.
