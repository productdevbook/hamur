# Toolbar

A row of buttons, links and inputs that the arrow keys move between as one stop.

## Usage

`Toolbar` holds `ToolbarButton`s, `ToolbarLink`s and `ToolbarInput`s, grouped with `ToolbarGroup` and split by `ToolbarSeparator`. Buttons and links look like small ghost and link buttons; give the toolbar and each group an `aria-label`. Tab reaches the toolbar once and the arrow keys move inside it, from the headless [Toolbar](/docs/toolbar). A Toggle Group can sit in it for buttons that stay pressed.

## Examples

| Example | Shows                                        |
| ------- | -------------------------------------------- |
| Default | Two groups of formatting buttons and a link. |

## Notes

shadcn/ui has no Toolbar, so this item takes Base UI's component ID as its slug and one name per Base UI part. Its buttons and links take Button's classes.
