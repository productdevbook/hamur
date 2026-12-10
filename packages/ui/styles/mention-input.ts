// No shadcn item: hamur's own Mention Input, with its component ID as slug
// (docs/design/log/mention-input.md, decision 66). The Input takes `textarea`'s classes
// (styles/textarea.ts) and the popup parts `combobox`'s (styles/combobox.ts), copied since a style
// module imports only `cva`. The popup is placed at the trigger character, not under the field, so
// it takes a width of its own (`w-64`) instead of the anchor's; an Item has no check indicator, since
// inserting an item selects nothing (row 40).

export const mentionInputInputClassName =
  'flex field-sizing-content min-h-16 w-full rounded-md border border-input bg-transparent px-2.5 py-2 text-base shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40'

export const mentionInputPositionerClassName = 'isolate z-50'

export const mentionInputPopupClassName =
  'group/mention-input-popup relative max-h-(--available-height) w-64 max-w-(--available-width) origin-(--transform-origin) overflow-hidden rounded-md bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95'

export const mentionInputArrowClassName =
  'size-2.5 rotate-45 bg-popover data-[side=bottom]:-top-1 data-[side=left]:-right-1 data-[side=right]:-left-1 data-[side=top]:-bottom-1'

export const mentionInputListClassName =
  'max-h-[min(--spacing(72),var(--available-height))] scroll-py-1 overflow-y-auto overscroll-contain p-1 [scrollbar-width:none] data-empty:p-0 [&::-webkit-scrollbar]:hidden'

export const mentionInputItemClassName =
  "relative flex w-full cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:**:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

export const mentionInputEmptyClassName =
  'hidden w-full justify-center py-2 text-center text-sm text-muted-foreground group-data-empty/mention-input-popup:flex'

export const mentionInputGroupLabelClassName = 'px-2 py-1.5 text-xs text-muted-foreground'

export const mentionInputRowClassName = 'flex w-full items-center gap-1'

export const mentionInputSeparatorClassName = '-mx-1 my-1 h-px bg-border'
