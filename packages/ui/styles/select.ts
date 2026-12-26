// shadcn base-vega `select` (packages/ui/test/fixtures/shadcn/select.json, fetched 2026-11-05). The popup's
// `cn-menu-target` and `cn-menu-translucent` are placeholders shadcn's CLI resolves from its
// style item, as `cn-font-heading` is; they are left out (10 · As built, BN-309).

export const selectGroupClassName = 'scroll-my-1 p-1'

export const selectValueClassName = 'flex flex-1 text-left'

export const selectTriggerClassName =
  "flex w-fit items-center justify-between gap-1.5 rounded-md border border-input bg-transparent py-2 pr-2 pl-2.5 text-sm whitespace-nowrap shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-placeholder:text-muted-foreground data-[size=default]:h-9 data-[size=sm]:h-8 *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5 dark:bg-input/30 dark:hover:bg-input/50 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

/** The chevron the trigger renders after its children. */
export const selectTriggerIconClassName = 'pointer-events-none size-4 text-muted-foreground'

export const selectContentPositionerClassName = 'isolate z-50'

export const selectContentClassName =
  'relative isolate z-50 max-h-(--available-height) w-(--anchor-width) min-w-36 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-md bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-[align-trigger=true]:animate-none data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95'

export const selectLabelClassName = 'px-2 py-1.5 text-xs text-muted-foreground'

export const selectItemClassName =
  "relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground not-data-[variant=destructive]:focus:**:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2"

export const selectItemTextClassName = 'flex flex-1 shrink-0 gap-2 whitespace-nowrap'

export const selectItemIndicatorClassName =
  'pointer-events-none absolute right-2 flex size-4 items-center justify-center'

/** The check icon inside the item indicator, and the scroll arrows' chevrons. */
export const selectIconClassName = 'pointer-events-none'

export const selectSeparatorClassName = 'pointer-events-none -mx-1 my-1 h-px bg-border'

export const selectScrollUpButtonClassName =
  "top-0 z-10 flex w-full cursor-default items-center justify-center bg-popover py-1 [&_svg:not([class*='size-'])]:size-4"

export const selectScrollDownButtonClassName =
  "bottom-0 z-10 flex w-full cursor-default items-center justify-center bg-popover py-1 [&_svg:not([class*='size-'])]:size-4"

export const selectTriggerLabelClassName = 'text-sm font-medium'
