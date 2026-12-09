# Dialog

A window over the page that holds the reader until it is closed.

## Usage

`DialogContent` brings its own portal and overlay in React, Vue, Svelte and Solid, and a close button in the corner unless `showCloseButton` is false; in Angular the template writes `uiDialogPortal` and `uiDialogOverlay` itself. Open state, focus, Escape and outside clicks are the headless Dialog's: control it with `open` and its change event as the headless docs show.

## Examples

| Example | Shows                                                                          |
| ------- | ------------------------------------------------------------------------------ |
| Default | A trigger styled as an outline button, a title, a description and two actions. |
