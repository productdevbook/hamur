# Command

A search box over a list of commands, inline or in a dialog.

## Usage

Pass the items, or groups of items (`{ value, items }`), to `Command`. Render them with a function child of `CommandList`: a `CommandItem` per item, or a `CommandGroup` with a `heading` and its `group.items`. `CommandEmpty` shows when nothing matches. `CommandDialog` puts the whole thing in a Dialog. Filtering and the keyboard come from the headless [Autocomplete](/docs/autocomplete), with its list inline.

## API

`Command` uses [Autocomplete](/docs/autocomplete) with `inline` and `open` enabled and `autoHighlight` set to `always`. The list stays visible as you filter it.

## Examples

| Example | Shows                                 |
| ------- | ------------------------------------- |
| Default | Grouped commands with a search input. |

## Notes

Differences from shadcn's: the props follow Base UI's Autocomplete, not cmdk. The items go to `Command` as `items` and are rendered by `CommandList`'s function child; static `CommandItem` children are not filtered, as cmdk filters them. `onSelect` on an item is `onClick`; `value` is the item itself, and `filter` (or `mode`) replaces cmdk's `filter` and `shouldFilter`. The highlighted item has `data-highlighted` where cmdk sets `data-selected`, and a disabled one `data-disabled`. `CommandEmpty` sits beside `CommandList`, not inside it. `CommandSeparator` is a list separator (`role="presentation"`).
