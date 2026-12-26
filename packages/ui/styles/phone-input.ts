// No shadcn item: hamur's own Phone Input, with its component ID as slug. The Trigger and the Input are
// one control: `input`'s box split in two, the Trigger rounded at the start edge, the Input at the end
// and one pixel over it. The popup is `combobox`'s, 288px wide instead of the anchor's, with its Search as
// a bare field over the list; the Item has no check of its own, the app writes the ItemIndicator (it
// sits at the end, after the calling code). Copied since a style module imports only `cva`.

export const phoneInputClassName = 'flex w-full min-w-0 items-center'

export const phoneInputTriggerClassName =
  'relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-s-md rounded-e-none border border-input bg-transparent px-2.5 text-sm whitespace-nowrap shadow-xs transition-[color,box-shadow] outline-none select-none hover:bg-muted focus-visible:z-10 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-expanded:bg-muted aria-invalid:border-destructive dark:bg-input/30 dark:hover:bg-input/50'

export const phoneInputValueClassName = 'truncate'

export const phoneInputFlagClassName = 'text-base leading-none'

export const phoneInputCallingCodeClassName = 'text-muted-foreground tabular-nums'

export const phoneInputIconClassName =
  'pointer-events-none flex size-4 items-center justify-center text-muted-foreground [&_svg]:size-4'

export const phoneInputInputClassName =
  'relative -ms-px h-9 min-w-0 flex-1 rounded-s-none rounded-e-md border border-input bg-transparent px-2.5 py-1 text-base tabular-nums shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:z-10 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40'

export const phoneInputPositionerClassName = 'isolate z-50'

export const phoneInputPopupClassName =
  'group/phone-input-popup relative flex max-h-(--available-height) w-72 max-w-(--available-width) origin-(--transform-origin) flex-col overflow-hidden rounded-md bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95'

export const phoneInputSearchClassName =
  'h-10 w-full shrink-0 rounded-none border-0 border-b border-input bg-transparent px-3 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset md:text-sm'

export const phoneInputListClassName =
  'max-h-[min(--spacing(64),calc(var(--available-height)---spacing(10)))] min-h-0 scroll-py-1 overflow-y-auto overscroll-contain p-1 [scrollbar-width:none] data-empty:p-0 [&::-webkit-scrollbar]:hidden'

export const phoneInputItemClassName =
  "relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 ps-2 pe-8 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:**:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

export const phoneInputItemIndicatorClassName =
  'pointer-events-none absolute end-2 flex size-4 items-center justify-center'

export const phoneInputGroupLabelClassName = 'px-2 py-1.5 text-xs text-muted-foreground'

export const phoneInputEmptyClassName =
  'hidden w-full justify-center py-6 text-center text-sm text-muted-foreground group-data-empty/phone-input-popup:flex'

export const phoneInputStatusClassName = 'px-3 py-1.5 text-xs text-muted-foreground empty:p-0'

export const phoneInputSeparatorClassName = '-mx-1 my-1 h-px bg-border'
