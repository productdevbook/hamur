# Floating Panel

A window inside the page that stays open while the rest of the page is used: moved by its title bar, resized from a corner, and maximized, minimized or closed from the buttons in the bar.

## Usage

Put a `FloatingPanelTrigger` and a `FloatingPanelPortal` inside `FloatingPanel`, and a `FloatingPanelPopup` inside the Portal. In the Popup, a `FloatingPanelDragHandle` holds the `FloatingPanelTitle`, `FloatingPanelMinimize`, `FloatingPanelMaximize` and `FloatingPanelClose`; a `FloatingPanelBody` holds the content and a `FloatingPanelDescription`; a `FloatingPanelResizeHandle` with `position="bottom-right"` resizes from the corner. The other seven positions (`top`, `right`, `bottom`, `left` and the corners) are edges or corners of their own. Opened, the Popup takes focus; the arrow keys move it, Shift with them by 10 pixels, and Alt with them resizes it. `defaultPosition`, `defaultSize`, `defaultStage`, `minSize`, `maxSize`, `boundary`, `draggable`, `resizable`, `labels` and the change and committed callbacks come from the headless [Floating Panel](/docs/floating-panel).

## Examples

| Example | Shows                                                                                                 |
| ------- | ----------------------------------------------------------------------------------------------------- |
| Default | A tool panel opened from a button, with a title bar, minimize, maximize and close, and a corner grip. |

## Notes

The Popup is the popover surface, 352 CSS pixels wide until a `size` is given, and never wider or taller than its boundary. It stacks above the page on `--panel-index`, so the panel used last is in front, with a larger shadow under `data-topmost`. Minimize, Maximize and Close are the [Button](/ui/components/button)'s ghost `icon-xs`, 24 by 24 CSS pixels (WCAG 2.5.8), with a focus ring (WCAG 2.4.7); their icons are hidden from assistive technology. The two toggles are named "Minimize" and "Maximize" through `labels` and say their state through `aria-pressed`, drawn as a muted background; Maximize shows a square, and two squares while maximized. Close is named by a visually hidden "Close". The Body scrolls and is hidden while minimized. The resize handles are 8 pixels wide on an edge and 16 on a corner, each with its resize cursor, and are hidden while maximized or minimized, where they cannot resize. Dragging is not the only way to move the panel (WCAG 2.5.7): the arrow keys move it, and buttons of the app can set `position`. This item takes Base UI's component ID as its slug and one name per Base UI part.
