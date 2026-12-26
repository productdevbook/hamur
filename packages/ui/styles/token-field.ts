export const tokenFieldInputClassName =
  'relative min-h-10 w-full min-w-0 wrap-anywhere data-empty:before:pointer-events-none data-empty:before:absolute data-empty:before:text-muted-foreground data-empty:before:content-[attr(data-placeholder)] [&_[data-token]]:rounded-sm [&_[data-token]]:bg-secondary [&_[data-token]]:px-1 [&_[data-token]]:py-0.5 [&_[data-token]]:font-medium [&_[data-token]]:text-secondary-foreground rounded-md border border-input bg-transparent px-2.5 py-2 text-base shadow-xs motion-safe:transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:cursor-not-allowed data-disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40'

export const tokenFieldPositionerClassName = 'isolate z-50'

export const tokenFieldPopupClassName =
  'group/token-field-popup relative max-h-(--available-height) w-64 max-w-(--available-width) origin-(--transform-origin) overflow-hidden rounded-md bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:animate-none'

export const tokenFieldArrowClassName =
  'size-2.5 rotate-45 bg-popover data-[side=bottom]:-top-1 data-[side=left]:-right-1 data-[side=right]:-left-1 data-[side=top]:-bottom-1'

export const tokenFieldListClassName =
  'max-h-[min(--spacing(72),var(--available-height))] scroll-py-1 overflow-y-auto overscroll-contain p-1 [scrollbar-width:none] data-empty:p-0 [&::-webkit-scrollbar]:hidden'

export const tokenFieldItemClassName =
  "relative flex w-full cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:**:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

export const tokenFieldEmptyClassName =
  'hidden w-full justify-center py-2 text-center text-sm text-muted-foreground group-data-empty/token-field-popup:flex'

export const tokenFieldGroupLabelClassName = 'px-2 py-1.5 text-xs text-muted-foreground'

export const tokenFieldRowClassName = 'flex w-full items-center gap-1'

export const tokenFieldSeparatorClassName = '-mx-1 my-1 h-px bg-border'
