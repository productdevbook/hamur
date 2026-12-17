# Popconfirm

A small confirmation card anchored to the button that asks, for an action that should not run on one press.

## Usage

`Popconfirm` holds a `PopconfirmTrigger` and a `PopconfirmPortal`, with a `PopconfirmPositioner` around the `PopconfirmPopup`. The popup holds an optional `PopconfirmArrow`, a `PopconfirmHeader` with the `PopconfirmTitle` and `PopconfirmDescription`, and a `PopconfirmFooter` with `PopconfirmCancel` and `PopconfirmConfirm`. Give the Root an `onConfirm`: a press of Confirm calls it and closes the popup, and a promise it returns keeps Confirm busy until it settles. The Positioner centers the popup on the trigger, 8 pixels away; `side`, `align` and the offsets are its props. Confirm takes `variant` and `size` (`default` and `sm`), `destructive` for a deletion; Cancel takes the same (`outline` and `sm`). Focus starts on Cancel, Escape and an outside press close the popup, and the keys, the focus return and the pending state come from the headless [Popconfirm](/docs/popconfirm).

## Examples

| Example | Shows                                                                                |
| ------- | ------------------------------------------------------------------------------------ |
| Default | A Delete project button asking "Delete this project?" with Cancel and a Delete step. |

## Notes

The Popup is [Popover](/ui/components/popover)'s card narrowed to `w-64`, an `alertdialog` named by its Title and described by its Description. The Arrow is a rotated square drawn with a border on its two outer edges, on whichever side the popup sits. Cancel and Confirm are [Button](/ui/components/button)'s variants at `sm`, 32 pixels tall (WCAG 2.5.8), with Button's focus ring (WCAG 2.4.7). While Confirm is pending it is `aria-disabled`, dimmed, shows a progress cursor and a spinning ring before its label, so the state is not colour alone (WCAG 1.4.1); Cancel stays usable. This item takes Base UI's component ID as its slug and one name per Base UI part, with `PopconfirmHeader` and `PopconfirmFooter` added as layout.
