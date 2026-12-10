export const transferListClassName =
  'grid w-full gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-stretch'

export const transferListSourceClassName = 'flex min-w-0 flex-col gap-2'

export const transferListTargetClassName = 'flex min-w-0 flex-col gap-2'

export const transferListLabelClassName = 'text-sm font-medium'

export const transferListFilterClassName =
  'h-8 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40'

export const transferListListClassName =
  'flex h-64 w-full min-w-0 flex-col gap-0.5 overflow-auto rounded-md border border-foreground/50 p-1 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[orientation=horizontal]:flex-row data-disabled:opacity-50 data-drop-target:bg-accent dark:bg-input/30'

export const transferListItemClassName =
  "relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm outline-hidden select-none hover:bg-accent hover:text-accent-foreground data-highlighted:bg-accent data-highlighted:text-accent-foreground data-selected:bg-primary/10 data-selected:font-medium data-selected:data-highlighted:bg-primary/20 data-selected:hover:bg-primary/20 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset data-disabled:pointer-events-none data-disabled:opacity-50 data-dragging:opacity-50 data-[drop-target=before]:before:absolute data-[drop-target=before]:before:inset-x-1 data-[drop-target=before]:before:-top-0.5 data-[drop-target=before]:before:h-0.5 data-[drop-target=before]:before:rounded-full data-[drop-target=before]:before:bg-primary data-[drop-target=after]:after:absolute data-[drop-target=after]:after:inset-x-1 data-[drop-target=after]:after:-bottom-0.5 data-[drop-target=after]:after:h-0.5 data-[drop-target=after]:after:rounded-full data-[drop-target=after]:after:bg-primary in-data-[orientation=horizontal]:w-auto in-data-[orientation=horizontal]:shrink-0 forced-colors:data-selected:outline-1 forced-colors:data-selected:-outline-offset-1 forced-colors:data-selected:outline-solid forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-solid [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

export const transferListItemTextClassName = 'flex flex-1 shrink-0 gap-2 whitespace-nowrap'

export const transferListItemIndicatorClassName =
  'group/transfer-list-item-indicator pointer-events-none absolute right-2 flex size-4 items-center justify-center rounded-[4px] border border-input text-primary-foreground shadow-xs dark:bg-input/30 data-selected:border-primary data-selected:bg-primary [&>svg]:size-3.5'

export const transferListItemIndicatorCheckClassName =
  'hidden group-data-selected/transfer-list-item-indicator:block'

export const transferListEmptyClassName = 'py-6 text-center text-sm text-muted-foreground'

export const transferListActionsClassName = 'flex flex-row justify-center gap-2 sm:flex-col'

export const transferListActionClassName = 'data-disabled:opacity-50'

export const transferListActionIconClassName = 'rotate-90 sm:rotate-0 rtl:sm:-scale-x-100'
