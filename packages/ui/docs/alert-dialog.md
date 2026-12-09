# Alert Dialog

A dialog that interrupts the reader with something important and waits for an answer.

## Usage

`AlertDialog` holds `AlertDialogTrigger` and `AlertDialogContent`; put `AlertDialogHeader` (with `AlertDialogTitle`, `AlertDialogDescription` and, for an icon, `AlertDialogMedia`) and `AlertDialogFooter` (with `AlertDialogCancel` and `AlertDialogAction`) inside the content. `size="sm"` makes the content narrow. The content brings its own portal and overlay in React, Vue, Svelte and Solid; in Angular the template writes `uiAlertDialogPortal` itself. Unlike a Dialog, a click outside does not close it, and focus moves into it; both come from the headless [Alert Dialog](/docs/alert-dialog).

## Examples

| Example | Shows                                                       |
| ------- | ----------------------------------------------------------- |
| Default | A trigger, a title, a description, and Cancel and Continue. |
