// shadcn base-vega `context-menu` (packages/ui/test/fixtures/shadcn/context-menu.json, fetched 2026-11-05),
// a Base UI ContextMenu. As in `dropdown-menu`, `cn-menu-target` and `cn-menu-translucent` are
// left out and `cn-rtl-flip` is `rtl:rotate-180`.

export const contextMenuTriggerClassName = 'select-none'

export const contextMenuContentPositionerClassName = 'isolate z-50 outline-none'

export const contextMenuContentClassName =
  'z-50 max-h-(--available-height) min-w-36 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-md bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 outline-none data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95'

export const contextMenuLabelClassName =
  'px-2 py-1.5 text-xs font-medium text-muted-foreground data-inset:pl-8'

export const contextMenuItemClassName =
  "group/context-menu-item relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-inset:pl-8 data-[variant=destructive]:text-destructive data-[variant=destructive]:focus:bg-destructive/10 data-[variant=destructive]:focus:text-destructive dark:data-[variant=destructive]:focus:bg-destructive/20 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 focus:*:[svg]:text-accent-foreground data-[variant=destructive]:*:[svg]:text-destructive"

export const contextMenuSubTriggerClassName =
  "flex cursor-default items-center rounded-sm px-2 py-1.5 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-inset:pl-8 data-open:bg-accent data-open:text-accent-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

/** The chevron the sub-trigger renders after its children. */
export const contextMenuSubTriggerIconClassName = 'ml-auto rtl:rotate-180'

export const contextMenuSubContentClassName = 'shadow-lg'

export const contextMenuCheckboxItemClassName =
  "relative flex cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-inset:pl-8 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

export const contextMenuRadioItemClassName =
  "relative flex cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-inset:pl-8 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

/** The span around the check of a checkbox or radio item. */
export const contextMenuItemIndicatorClassName = 'pointer-events-none absolute right-2'

export const contextMenuSeparatorClassName = '-mx-1 my-1 h-px bg-border'

export const contextMenuShortcutClassName =
  'ml-auto text-xs tracking-widest text-muted-foreground group-focus/context-menu-item:text-accent-foreground'
