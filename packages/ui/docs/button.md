# Button

A button, or a link or trigger that looks like one.

## Usage

Pick the look with `variant` (`default`, `secondary`, `outline`, `ghost`, `destructive`, `link`) and the height with `size`; the `icon` sizes make a square button for an icon alone. Every other prop goes to the headless Button, so `disabled` and `focusableWhenDisabled` behave as there.

To give another part the button's look, render the part as the Button: React and Solid pass it to `render`, Svelte to a `render` snippet, Vue as a `render` VNode, and Angular writes `uiButton` on the part's element.

## Examples

| Example  | Shows                                       |
| -------- | ------------------------------------------- |
| Default  | The default and outline looks side by side. |
| Variants | Each `variant`.                             |
| Sizes    | `xs`, `sm`, the default and `lg`.           |
