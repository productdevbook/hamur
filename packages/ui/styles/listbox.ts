// No shadcn item: hamur's own Listbox, with its component ID as slug (docs/design/log/listbox.md).
// It is `select`'s list laid out in the page: the box is `input`'s (border, radius, shadow, dark
// ground), the rows `select`'s items, with `grid-list`'s tint for what is selected. The Item holds
// focus, so the ring is drawn inside it.

export const listboxClassName =
  'flex w-full min-w-0 flex-col gap-0.5 overflow-auto rounded-md border border-input p-1 text-sm shadow-xs outline-none data-[orientation=horizontal]:flex-row data-disabled:opacity-50 dark:bg-input/30'

export const listboxItemClassName =
  "relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm outline-hidden select-none hover:bg-accent hover:text-accent-foreground data-highlighted:bg-accent data-highlighted:text-accent-foreground data-selected:bg-primary/10 data-selected:font-medium data-selected:data-highlighted:bg-primary/20 data-selected:hover:bg-primary/20 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset data-disabled:pointer-events-none data-disabled:opacity-50 in-data-[orientation=horizontal]:w-auto in-data-[orientation=horizontal]:shrink-0 forced-colors:data-selected:outline-1 forced-colors:data-selected:-outline-offset-1 forced-colors:data-selected:outline-solid forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-solid [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

export const listboxItemTextClassName = 'flex flex-1 shrink-0 gap-2 whitespace-nowrap'

/** `select`'s check at the row's end; in a `multiple` listbox it is `checkbox`'s box. */
export const listboxItemIndicatorClassName =
  'group/listbox-item-indicator pointer-events-none absolute right-2 flex size-4 items-center justify-center text-primary [&>svg]:size-3.5 in-data-multiple:rounded-[4px] in-data-multiple:border in-data-multiple:border-input in-data-multiple:text-primary-foreground in-data-multiple:shadow-xs dark:in-data-multiple:bg-input/30 in-data-multiple:data-selected:border-primary in-data-multiple:data-selected:bg-primary'

/** The indicator's lucide Check, shown while the row is selected (a `keepMounted` box stays). */
export const listboxItemIndicatorCheckClassName =
  'hidden group-data-selected/listbox-item-indicator:block'

export const listboxGroupClassName = 'flex flex-col gap-0.5'

/** `select`'s label. */
export const listboxGroupLabelClassName = 'px-2 py-1.5 text-xs text-muted-foreground'

/** `select`'s separator. */
export const listboxSeparatorClassName = 'pointer-events-none -mx-1 my-1 h-px bg-border'

export const listboxEmptyClassName = 'py-6 text-center text-sm text-muted-foreground'
