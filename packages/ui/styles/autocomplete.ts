// No shadcn item: hamur's own Autocomplete under Base UI's component ID, one name per part. The
// Input is `input`'s box, or the Input Group's when it sits in `AutocompleteInputGroup`, which
// takes `input-group`'s box with the focus ring on the group. The popup parts are `combobox`'s,
// copied since a style module imports only `cva`; an Item has no check indicator, since an
// Autocomplete selects nothing. The Trigger and the Clear take `button`'s ghost `icon-xs` (24 by
// 24 CSS pixels, WCAG 2.5.8) in the framework files.

export const autocompleteInputGroupClassName =
  'group/autocomplete-input-group relative flex h-9 w-full min-w-0 items-center gap-0.5 rounded-md border border-input pe-1 shadow-xs transition-[color,box-shadow] outline-none has-[[data-slot=autocomplete-input]:focus-visible]:border-ring has-[[data-slot=autocomplete-input]:focus-visible]:ring-3 has-[[data-slot=autocomplete-input]:focus-visible]:ring-ring/50 has-[[data-slot=autocomplete-input][aria-invalid=true]]:border-destructive has-[[data-slot=autocomplete-input][aria-invalid=true]]:ring-3 has-[[data-slot=autocomplete-input][aria-invalid=true]]:ring-destructive/20 data-disabled:opacity-50 dark:bg-input/30'

export const autocompleteInputClassName =
  'h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 in-data-[slot=autocomplete-input-group]:flex-1 in-data-[slot=autocomplete-input-group]:rounded-none in-data-[slot=autocomplete-input-group]:border-0 in-data-[slot=autocomplete-input-group]:bg-transparent in-data-[slot=autocomplete-input-group]:shadow-none in-data-[slot=autocomplete-input-group]:ring-0 in-data-[slot=autocomplete-input-group]:focus-visible:ring-0 dark:in-data-[slot=autocomplete-input-group]:bg-transparent'

export const autocompleteTriggerClassName = 'text-muted-foreground'

export const autocompleteClearClassName = 'text-muted-foreground'

export const autocompleteTriggerLabelClassName = 'sr-only'

export const autocompleteClearLabelClassName = 'sr-only'

export const autocompleteIconClassName =
  "pointer-events-none flex size-4 shrink-0 items-center justify-center text-muted-foreground [&_svg:not([class*='size-'])]:size-4"

export const autocompleteBackdropClassName =
  'fixed inset-0 isolate z-50 bg-black/10 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0'

export const autocompletePositionerClassName = 'isolate z-50'

export const autocompletePopupClassName =
  'group/autocomplete-popup relative max-h-(--available-height) w-(--anchor-width) max-w-(--available-width) min-w-(--anchor-width) origin-(--transform-origin) overflow-hidden rounded-md bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95'

export const autocompleteArrowClassName =
  'size-2.5 rotate-45 bg-popover data-[side=bottom]:-top-1 data-[side=left]:-right-1 data-[side=right]:-left-1 data-[side=top]:-bottom-1'

export const autocompleteListClassName =
  'max-h-[min(--spacing(72),var(--available-height))] scroll-py-1 overflow-y-auto overscroll-contain p-1 [scrollbar-width:none] data-empty:p-0 [&::-webkit-scrollbar]:hidden'

export const autocompleteItemClassName =
  "relative flex w-full cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:**:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

export const autocompleteRowClassName = 'flex w-full items-center gap-1'

export const autocompleteGroupLabelClassName = 'px-2 py-1.5 text-xs text-muted-foreground'

export const autocompleteEmptyClassName =
  'hidden w-full justify-center py-2 text-center text-sm text-muted-foreground group-data-empty/autocomplete-popup:flex'

export const autocompleteSeparatorClassName = '-mx-1 my-1 h-px bg-border'

export const autocompleteStatusClassName = 'px-3 py-2 text-xs text-muted-foreground empty:p-0'
