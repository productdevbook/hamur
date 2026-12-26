// shadcn base-vega `combobox` (packages/ui/test/fixtures/shadcn/combobox.json, fetched 2026-11-05). As in
// `select`, the popup's `cn-menu-target` and `cn-menu-translucent` placeholders are left out.
// The list's `no-scrollbar` is a utility of `shadcn/tailwind.css`, which the theme does not
// import (10 · As built, BN-311); it is written as `[scrollbar-width:none]
// [&::-webkit-scrollbar]:hidden`, the same two rules.

export const comboboxTriggerClassName = "[&_svg:not([class*='size-'])]:size-4"

/** The chevron of the trigger and the icons of the clear, item and chip-remove buttons. */
export const comboboxIconClassName = 'pointer-events-none'

export const comboboxTriggerIconClassName = 'pointer-events-none size-4 text-muted-foreground'

export const comboboxInputClassName = 'w-auto'

/** The trigger inside `ComboboxInput`, an `InputGroupButton`. */
export const comboboxInputTriggerClassName =
  'group-has-data-[slot=combobox-clear]/input-group:hidden data-pressed:bg-transparent'

export const comboboxContentPositionerClassName = 'isolate z-50'

export const comboboxContentClassName =
  'group/combobox-content relative max-h-(--available-height) w-(--anchor-width) max-w-(--available-width) min-w-[calc(var(--anchor-width)+--spacing(7))] origin-(--transform-origin) overflow-hidden rounded-md bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-[chips=true]:min-w-(--anchor-width) data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 *:data-[slot=input-group]:m-1 *:data-[slot=input-group]:mb-0 *:data-[slot=input-group]:h-8 *:data-[slot=input-group]:border-input/30 *:data-[slot=input-group]:bg-input/30 *:data-[slot=input-group]:shadow-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95'

export const comboboxListClassName =
  'max-h-[min(calc(--spacing(72)---spacing(9)),calc(var(--available-height)---spacing(9)))] scroll-py-1 overflow-y-auto overscroll-contain p-1 [scrollbar-width:none] data-empty:p-0 [&::-webkit-scrollbar]:hidden'

export const comboboxItemClassName =
  "relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground not-data-[variant=destructive]:data-highlighted:**:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

export const comboboxItemIndicatorClassName =
  'pointer-events-none absolute right-2 flex size-4 items-center justify-center'

export const comboboxLabelClassName = 'px-2 py-1.5 text-xs text-muted-foreground'

export const comboboxEmptyClassName =
  'hidden w-full justify-center py-2 text-center text-sm text-muted-foreground group-data-empty/combobox-content:flex'

export const comboboxSeparatorClassName = '-mx-1 my-1 h-px bg-border'

export const comboboxChipsClassName =
  'flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border border-input bg-transparent bg-clip-padding px-2.5 py-1.5 text-sm shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-aria-invalid:border-destructive has-aria-invalid:ring-3 has-aria-invalid:ring-destructive/20 has-data-[slot=combobox-chip]:px-1.5 dark:bg-input/30 dark:has-aria-invalid:border-destructive/50 dark:has-aria-invalid:ring-destructive/40'

export const comboboxChipClassName =
  'flex min-h-[calc(--spacing(5.5))] w-fit max-w-full items-center justify-center gap-1 rounded-sm bg-muted px-1.5 text-xs font-medium wrap-anywhere text-foreground has-disabled:pointer-events-none has-disabled:cursor-not-allowed has-disabled:opacity-50 has-data-[slot=combobox-chip-remove]:pr-0'

export const comboboxChipRemoveClassName = '-ml-1 opacity-50 hover:opacity-100'

export const comboboxChipInputClassName = 'min-w-16 flex-1 outline-none'

export const comboboxTriggerLabelClassName = 'text-sm font-medium'

export const comboboxStatusClassName = 'px-3 py-2 text-xs text-muted-foreground empty:p-0'

export const comboboxRowClassName = 'flex gap-1'
