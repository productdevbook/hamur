// shadcn base-vega `dropdown-menu` (packages/ui/test/fixtures/shadcn/dropdown-menu.json, fetched 2026-11-05),
// a Base UI Menu. The popups' `cn-menu-target` and `cn-menu-translucent` placeholders are left out,
// as in `select` (BN-320); the sub-trigger chevron's `cn-rtl-flip` is `rtl:rotate-180` (BN-319).
// A filter keeps focus in the input while the active item gets `data-highlighted`.

export const dropdownMenuContentPositionerClassName = 'isolate z-50 outline-none'

export const dropdownMenuContentClassName =
  'z-50 max-h-(--available-height) w-(--anchor-width) min-w-32 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-md bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 outline-none data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:overflow-hidden data-closed:fade-out-0 data-closed:zoom-out-95'

export const dropdownMenuLabelClassName =
  'px-2 py-1.5 text-xs font-medium text-muted-foreground data-inset:pl-8'

export const dropdownMenuItemClassName =
  "group/dropdown-menu-item relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground not-data-[variant=destructive]:data-highlighted:**:text-accent-foreground data-inset:pl-8 data-[variant=destructive]:text-destructive data-[variant=destructive]:data-highlighted:bg-destructive/10 data-[variant=destructive]:data-highlighted:text-destructive dark:data-[variant=destructive]:data-highlighted:bg-destructive/20 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 data-[variant=destructive]:*:[svg]:text-destructive"

export const dropdownMenuSubTriggerClassName =
  "flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground not-data-[variant=destructive]:data-highlighted:**:text-accent-foreground data-inset:pl-8 data-popup-open:bg-accent data-popup-open:text-accent-foreground data-open:bg-accent data-open:text-accent-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

/** The chevron the sub-trigger renders after its children. */
export const dropdownMenuSubTriggerIconClassName = 'ml-auto rtl:rotate-180'

export const dropdownMenuSubContentClassName =
  'w-auto min-w-[96px] rounded-md bg-popover p-1 text-popover-foreground shadow-lg ring-1 ring-foreground/10 duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95'

export const dropdownMenuCheckboxItemClassName =
  "relative flex cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:**:text-accent-foreground data-inset:pl-8 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

export const dropdownMenuRadioItemClassName =
  "relative flex cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:**:text-accent-foreground data-inset:pl-8 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

/** The span around the check of a checkbox or radio item. */
export const dropdownMenuItemIndicatorClassName =
  'pointer-events-none absolute right-2 flex items-center justify-center'

export const dropdownMenuSeparatorClassName = '-mx-1 my-1 h-px bg-border'

export const dropdownMenuShortcutClassName =
  'ml-auto text-xs tracking-widest text-muted-foreground group-focus/dropdown-menu-item:text-accent-foreground'

export const dropdownMenuInputClassName =
  'h-8 w-full rounded-lg bg-input/30 px-2 text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50'

export const dropdownMenuListClassName =
  'max-h-72 forced-colors:**:data-highlighted:outline-[Highlight] scroll-py-1 overflow-x-hidden overflow-y-auto outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'

export const dropdownMenuClearClassName =
  'inline-flex min-h-6 min-w-6 items-center justify-center rounded-md text-sm hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring'

export const dropdownMenuEmptyClassName = 'py-6 text-center text-sm empty:py-0'
