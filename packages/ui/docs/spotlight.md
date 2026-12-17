# Spotlight

A command palette in a dialog: a trigger or a keyboard shortcut opens a search field over a filtered list of commands, and running one closes the dialog.

## Usage

Put a `SpotlightTrigger` and `SpotlightPortal` in `Spotlight`. The Portal holds a `SpotlightBackdrop` and a `SpotlightViewport` around the `SpotlightPopup`, and the Popup holds a `SpotlightTitle`, a `SpotlightDescription`, a `SpotlightInput`, a `SpotlightList` of `SpotlightItem`s, an optional `SpotlightEmpty` for a query that matches nothing, an optional `SpotlightStatus` that announces the result count and a `SpotlightClose`. `SpotlightCollection` renders an Item for each matching entry of `items`, and `SpotlightGroup` with a `SpotlightGroupLabel` heads a group of them. `hotkey` (`"Mod+K"`) opens the palette from anywhere on the page; `items`, `value`, `onValueChange`, `open` and the rest come from the headless [Spotlight](/docs/spotlight).

## Examples

| Example | Shows                                                                               |
| ------- | ----------------------------------------------------------------------------------- |
| Default | A search button with its shortcut and a list of commands, some with their own keys. |

## Notes

The Popup is placed a third of the way down the viewport, up to 32 rem wide, with the [Command](/ui/components/command)'s list and highlight. The Title and the Description are visually hidden and name the dialog for assistive technology (WCAG 4.1.2); give the Input a label as well. The Trigger is an outline [Button](/ui/components/button) and the Close a ghost icon button, 32 CSS pixels square. Focus moves to the Input on open and returns to the Trigger on close, Arrow Up and Arrow Down move the highlight, Enter runs the highlighted Item and Escape closes the dialog. Keep a key hint in the Trigger as text: the shortcut does not announce itself. This item takes Base UI's component ID as its slug and one name per Base UI part.
