# Progress

A bar that shows how far a task has come.

## Usage

Pass `value` (0 to 100 by default, or set `min` and `max`); `null` makes it indeterminate. `Progress` renders its track and indicator itself after its children, so a `ProgressLabel` and a `ProgressValue` go inside it. Give it a label, with `ProgressLabel` or `aria-label`. The `progressbar` role and its values come from the headless [Progress](/docs/progress).

## Examples

| Example | Shows                                   |
| ------- | --------------------------------------- |
| Default | A bar that moves from 13 to 66 percent. |
