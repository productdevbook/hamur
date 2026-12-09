// No shadcn item: hamur's Cascader, with its component ID as slug (docs/design/log/cascader.md,
// decision 52). The Label is `label`'s, the trigger, the popup and the Input `tree-select`'s
// (styles/tree-select.ts), copied since a style module imports only `cva`. The columns sit side by
// side with a rule between them, each a scrolling list of `listbox`'s rows, the open path tinted;
// a parent ends in lucide's Chevron Right and the chosen leaf shows a Check. Inside a
// multiselectable tree the indicator is `checkbox`'s box at the row's start. Without the popup
// around them, the columns take `listbox`'s box.

export const cascaderLabelClassName =
  'flex items-center gap-2 text-sm leading-none font-medium select-none group-data-disabled:pointer-events-none group-data-disabled:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50'

export const cascaderTriggerClassName =
  "flex w-fit items-center justify-between gap-1.5 rounded-md border border-input bg-transparent py-2 pr-2 pl-2.5 text-sm whitespace-nowrap shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-[size=default]:h-9 data-[size=sm]:h-8 *:data-[slot=cascader-value]:line-clamp-1 *:data-[slot=cascader-value]:flex *:data-[slot=cascader-value]:items-center *:data-[slot=cascader-value]:gap-1.5 dark:bg-input/30 dark:hover:bg-input/50 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

export const cascaderValueClassName = 'flex flex-1 text-left data-placeholder:text-muted-foreground'

/** The Base UI icon around lucide's Chevron Down. */
export const cascaderIconClassName =
  'pointer-events-none flex size-4 shrink-0 items-center justify-center text-muted-foreground'

export const cascaderClearClassName = 'text-muted-foreground'

export const cascaderBackdropClassName = 'fixed inset-0'

export const cascaderPositionerClassName = 'isolate z-50'

/** `tree-select`'s popup, as wide as its columns: at least the trigger, at most the room left. */
export const cascaderPopupClassName =
  'relative isolate z-50 flex max-h-(--available-height) w-max max-w-(--available-width) min-w-(--anchor-width) origin-(--transform-origin) flex-col overflow-hidden rounded-md bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95'

export const cascaderArrowClassName =
  'size-2.5 rotate-45 bg-popover data-[side=bottom]:-top-1 data-[side=left]:-right-1 data-[side=right]:-left-1 data-[side=top]:-bottom-1'

export const cascaderInputClassName =
  'm-1 mb-0 h-8 min-w-0 shrink-0 rounded-md border border-input/30 bg-input/30 px-2.5 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'

export const cascaderColumnsClassName =
  'flex max-w-full min-h-0 min-w-0 overflow-x-auto overscroll-x-contain text-sm outline-none not-in-data-[slot=cascader-popup]:w-fit not-in-data-[slot=cascader-popup]:rounded-md not-in-data-[slot=cascader-popup]:border not-in-data-[slot=cascader-popup]:border-input not-in-data-[slot=cascader-popup]:shadow-xs dark:not-in-data-[slot=cascader-popup]:bg-input/30'

/** One column; the search results span the popup, a loading column pulses, an empty one hides. */
export const cascaderColumnClassName =
  'flex max-h-72 w-44 shrink-0 scroll-py-1 flex-col gap-px overflow-y-auto overscroll-contain border-border p-1 not-first:border-s data-loading:cursor-progress data-loading:bg-muted/50 data-loading:motion-safe:animate-pulse data-results:w-full data-results:min-w-56 data-empty:not-data-loading:hidden'

export const cascaderItemClassName =
  "relative flex h-8 w-full shrink-0 cursor-default items-center gap-2 rounded-sm px-2 text-sm outline-hidden select-none hover:bg-accent hover:text-accent-foreground data-expanded:bg-muted data-highlighted:bg-accent data-highlighted:text-accent-foreground data-selected:font-medium data-checked:font-medium focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset data-disabled:pointer-events-none data-disabled:opacity-50 data-loading:cursor-progress data-load-error:text-destructive forced-colors:data-highlighted:outline-2 forced-colors:data-highlighted:-outline-offset-2 forced-colors:data-highlighted:outline-solid forced-colors:data-selected:outline-1 forced-colors:data-selected:-outline-offset-1 forced-colors:data-selected:outline-solid [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

export const cascaderItemTextClassName = 'min-w-0 flex-1 truncate'

export const cascaderItemIndicatorClassName =
  'group/cascader-item-indicator flex size-4 shrink-0 items-center justify-center text-primary [&>svg]:size-3.5 in-aria-multiselectable:order-first in-aria-multiselectable:rounded-[4px] in-aria-multiselectable:border in-aria-multiselectable:border-input in-aria-multiselectable:text-primary-foreground in-aria-multiselectable:shadow-xs dark:in-aria-multiselectable:bg-input/30 in-aria-multiselectable:data-checked:border-primary in-aria-multiselectable:data-checked:bg-primary in-aria-multiselectable:data-indeterminate:border-primary in-aria-multiselectable:data-indeterminate:bg-primary in-aria-multiselectable:data-selected:border-primary in-aria-multiselectable:data-selected:bg-primary'

export const cascaderItemIndicatorCheckClassName =
  'hidden group-data-checked/cascader-item-indicator:block group-data-selected/cascader-item-indicator:block'

export const cascaderItemIndicatorMixedClassName =
  'hidden group-data-indeterminate/cascader-item-indicator:block'

/** A parent's lucide Chevron Right, turned in right-to-left text. */
export const cascaderItemIconClassName =
  'flex size-4 shrink-0 items-center justify-center text-muted-foreground data-loading:motion-safe:animate-pulse data-load-error:text-destructive rtl:[&>svg]:-scale-x-100'

export const cascaderEmptyClassName = 'py-6 text-center text-sm text-muted-foreground'

export const cascaderStatusClassName = 'px-2 py-1.5 text-xs text-muted-foreground empty:hidden'
