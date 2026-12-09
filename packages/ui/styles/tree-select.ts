// No shadcn item: hamur's TreeSelect, with its component ID as slug (docs/design/log/tree.md,
// decision 24; tree-research.md 5.11). The trigger and the popup take `select`'s classes
// (styles/select.ts), the Input `combobox`'s input in its popup, the rows and their parts the
// `tree` item's (styles/tree.ts), copied since a style module imports only `cva`; a row that
// matches the Input's query is `font-medium`.

export const treeSelectTriggerClassName =
  "flex w-fit items-center justify-between gap-1.5 rounded-md border border-input bg-transparent py-2 pr-2 pl-2.5 text-sm whitespace-nowrap shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-[size=default]:h-9 data-[size=sm]:h-8 *:data-[slot=tree-select-value]:line-clamp-1 *:data-[slot=tree-select-value]:flex *:data-[slot=tree-select-value]:items-center *:data-[slot=tree-select-value]:gap-1.5 dark:bg-input/30 dark:hover:bg-input/50 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

export const treeSelectValueClassName =
  'flex flex-1 text-left data-placeholder:text-muted-foreground'

/** The Base UI icon around lucide's Chevron Down. */
export const treeSelectIconClassName =
  'pointer-events-none flex size-4 shrink-0 items-center justify-center text-muted-foreground'

export const treeSelectClearClassName = 'text-muted-foreground'

export const treeSelectBackdropClassName = 'fixed inset-0'

export const treeSelectPositionerClassName = 'isolate z-50'

export const treeSelectPopupClassName =
  'relative isolate z-50 flex max-h-(--available-height) w-(--anchor-width) max-w-(--available-width) min-w-48 origin-(--transform-origin) flex-col overflow-hidden rounded-md bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95'

export const treeSelectArrowClassName =
  'size-2.5 rotate-45 bg-popover data-[side=bottom]:-top-1 data-[side=left]:-right-1 data-[side=right]:-left-1 data-[side=top]:-bottom-1'

export const treeSelectInputClassName =
  'm-1 mb-0 h-8 min-w-0 shrink-0 rounded-md border border-input/30 bg-input/30 px-2.5 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'

export const treeSelectTreeClassName =
  'flex max-h-72 min-h-0 w-full min-w-0 flex-col gap-px scroll-py-1 overflow-y-auto overscroll-contain p-1 text-sm outline-none'

export const treeSelectItemClassName =
  'group/tree-item flex min-w-0 flex-col gap-px outline-none data-moving:opacity-50'

export const treeSelectItemContentClassName =
  "relative flex h-8 w-full min-w-0 cursor-default items-center gap-1.5 rounded-sm pr-2 pl-[calc((var(--tree-item-level,1)-1)*--spacing(5)+--spacing(2))] text-sm outline-hidden select-none hover:bg-muted [[role=treeitem]:focus-visible>&]:ring-2 [[role=treeitem]:focus-visible>&]:ring-ring/50 [[role=treeitem]:focus-visible>&]:ring-inset data-highlighted:bg-accent data-highlighted:text-accent-foreground data-selected:bg-primary/10 data-selected:font-medium data-selected:text-foreground data-selected:data-highlighted:bg-primary/15 data-match:font-medium data-disabled:pointer-events-none data-disabled:opacity-50 data-loading:cursor-progress data-load-error:text-destructive forced-colors:data-highlighted:outline-2 forced-colors:data-highlighted:-outline-offset-2 forced-colors:data-highlighted:outline-solid forced-colors:data-selected:outline-1 forced-colors:data-selected:-outline-offset-1 forced-colors:data-selected:outline-solid [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

export const treeSelectItemToggleClassName =
  'flex size-4 shrink-0 items-center justify-center text-muted-foreground data-leaf:invisible data-loading:motion-safe:animate-pulse [&>svg]:transition-[rotate] [&>svg]:duration-150 motion-reduce:[&>svg]:transition-none rtl:[&>svg]:-scale-x-100 data-expanded:[&>svg]:rotate-90 rtl:data-expanded:[&>svg]:-rotate-90'

export const treeSelectItemIndicatorClassName =
  'group/tree-item-indicator flex size-4 shrink-0 items-center justify-center text-primary [&>svg]:size-3.5 in-data-multiple:rounded-[4px] in-data-multiple:border in-data-multiple:border-input in-data-multiple:text-primary-foreground in-data-multiple:shadow-xs dark:in-data-multiple:bg-input/30 in-data-multiple:data-checked:border-primary in-data-multiple:data-checked:bg-primary in-data-multiple:data-indeterminate:border-primary in-data-multiple:data-indeterminate:bg-primary in-data-multiple:data-selected:border-primary in-data-multiple:data-selected:bg-primary'

export const treeSelectItemIndicatorCheckClassName =
  'hidden group-data-checked/tree-item-indicator:block group-data-selected/tree-item-indicator:block'

export const treeSelectItemIndicatorMixedClassName =
  'hidden group-data-indeterminate/tree-item-indicator:block'

export const treeSelectItemTextClassName = 'min-w-0 flex-1 truncate'

export const treeSelectGroupClassName =
  'flex h-(--tree-group-height) flex-col gap-px overflow-hidden transition-[height] duration-150 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none'

export const treeSelectEmptyClassName = 'py-6 text-center text-sm text-muted-foreground'

export const treeSelectStatusClassName = 'px-2 py-1.5 text-xs text-muted-foreground empty:hidden'
