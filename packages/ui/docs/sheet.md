# Sheet

A dialog that slides in from an edge of the screen, for content beside the page.

## Usage

`Sheet` holds `SheetTrigger` and `SheetContent`; put `SheetHeader` (with `SheetTitle` and `SheetDescription`), the body and `SheetFooter` inside the content, and `SheetClose` where a button should close it. `side` (`top`, `right`, `bottom`, `left`; `right` by default) picks the edge, and the close button in the corner stays unless `showCloseButton` is false. In Angular the template writes `hamurDialogPortal` itself. A Sheet is the headless [Dialog](/docs/dialog), so its open state, focus and Escape are the Dialog's.

## Examples

| Example | Shows                                     |
| ------- | ----------------------------------------- |
| Default | A profile form in a sheet from the right. |
| Side    | One trigger for each of the four `side`s. |
