// shadcn base-vega `command` (packages/ui/test/fixtures/shadcn/command.json, fetched 2026-11-06), built on
// Base UI's Autocomplete with its list inline instead of cmdk. cmdk's attributes are written as
// Base UI's: its `data-selected` (the item the keyboard is on) is `data-highlighted`, and
// `data-[disabled=true]:` is `data-disabled:`. cmdk's `[cmdk-group-heading]` is the Base UI group
// label `CommandGroup` renders for `heading`, so the group's `**:[[cmdk-group-heading]]:` utilities
// are that label's own string. The list's `no-scrollbar` is written `[scrollbar-width:none]
// [&::-webkit-scrollbar]:hidden`, as in `combobox` (10 · As built, BN-320). Base UI's empty
// part stays in the page with no children while items match, so its padding is dropped then
// (`empty:py-0`).

/** The element `Command` renders inside the Base UI root, which renders none. */
export const commandClassName =
  'flex size-full flex-col overflow-hidden rounded-xl! bg-popover p-1 text-popover-foreground'

/** `CommandDialog`'s `DialogContent`. */
export const commandDialogContentClassName = 'top-1/3 translate-y-0 overflow-hidden rounded-xl! p-0'

/** `CommandDialog`'s `DialogHeader`, holding the title and description for assistive technology. */
export const commandDialogHeaderClassName = 'sr-only'

export const commandInputWrapperClassName = 'p-1 pb-0'

/** The Input Group around the input. */
export const commandInputGroupClassName =
  'h-8! rounded-lg! border-input/30 bg-input/30 shadow-none! *:data-[slot=input-group-addon]:pl-2!'

export const commandInputClassName =
  'w-full text-sm outline-hidden disabled:cursor-not-allowed disabled:opacity-50'

/** The search icon in the input's addon. */
export const commandInputIconClassName = 'size-4 shrink-0 opacity-50'

export const commandListClassName =
  'max-h-72 scroll-py-1 overflow-x-hidden overflow-y-auto outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'

export const commandEmptyClassName = 'py-6 text-center text-sm empty:py-0'

export const commandGroupClassName = 'overflow-hidden p-1 text-foreground'

/** The group's `heading` (cmdk's `[cmdk-group-heading]`). */
export const commandGroupHeadingClassName = 'px-2 py-1.5 text-xs font-medium text-muted-foreground'

export const commandSeparatorClassName = '-mx-1 h-px w-auto bg-border'

export const commandItemClassName =
  "group/command-item relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none in-data-[slot=dialog-content]:rounded-lg! data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:bg-muted data-highlighted:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 data-highlighted:**:[svg]:text-foreground"

/** The check icon after an item's children, shown when the item has `data-checked="true"`. */
export const commandItemIconClassName =
  'ml-auto opacity-0 group-has-data-[slot=command-shortcut]/command-item:hidden group-data-[checked=true]/command-item:opacity-100'

export const commandShortcutClassName =
  'ml-auto text-xs tracking-widest text-muted-foreground group-data-highlighted/command-item:text-foreground'
