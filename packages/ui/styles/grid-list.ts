// No shadcn item: hamur's Grid List, with its component ID as slug
// (docs/design/log/grid-list.md, decision 40). A row is `item`'s `sm` size (media, title,
// description, actions); the Item is the focused element and draws no box, so the ring is drawn on
// its ItemContent. The drop line lies in the gap before or after the row: across it in a vertical
// list (`::before`), along it in a horizontal list and the wrapped layout (`::after`).

export const gridListClassName =
  'flex w-full min-w-0 flex-col gap-1 text-sm outline-none data-disabled:opacity-50 data-[orientation=horizontal]:flex-row data-[layout=grid]:grid data-[layout=grid]:grid-cols-[repeat(auto-fill,minmax(--spacing(40),1fr))] data-[layout=grid]:gap-2'

export const gridListItemClassName =
  'group/grid-list-item flex min-w-0 outline-none data-dragging:opacity-50 data-moving:opacity-50'

/** The row's one cell: `item`'s layout, tinted while highlighted and selected. */
export const gridListItemContentClassName =
  "relative flex w-full min-w-0 flex-wrap items-center gap-2.5 rounded-md border border-transparent px-3 py-2.5 text-sm transition-[color,background-color,border-color,box-shadow] duration-100 outline-hidden hover:bg-muted/50 data-highlighted:bg-muted/50 data-selected:border-primary/30 data-selected:bg-primary/10 data-disabled:opacity-50 in-data-[layout=grid]:h-full in-data-[layout=grid]:flex-col in-data-[layout=grid]:items-start in-data-[layout=grid]:border-border in-data-[layout=grid]:data-selected:border-primary/50 [[role=row]:focus-visible>&]:border-ring [[role=row]:focus-visible>&]:ring-[3px] [[role=row]:focus-visible>&]:ring-ring/50 data-drop-target:before:absolute data-drop-target:before:rounded-full data-drop-target:before:bg-primary data-drop-target:before:inset-x-1 data-drop-target:before:h-0.5 data-[drop-target=before]:before:-top-[3px] data-[drop-target=after]:before:-bottom-[3px] in-data-[layout=grid]:before:hidden in-data-[orientation=horizontal]:before:hidden data-drop-target:after:absolute data-drop-target:after:rounded-full data-drop-target:after:bg-primary data-drop-target:after:inset-y-1 data-drop-target:after:w-0.5 data-[drop-target=before]:after:-start-[3px] data-[drop-target=after]:after:-end-[3px] in-data-[layout=list]:in-data-[orientation=vertical]:after:hidden forced-colors:data-selected:outline-1 forced-colors:data-selected:-outline-offset-1 forced-colors:data-selected:outline-solid forced-colors:[[role=row]:focus-visible>&]:outline-2 forced-colors:[[role=row]:focus-visible>&]:outline-solid [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

/** `item`'s title. */
export const gridListItemTextClassName =
  'line-clamp-1 min-w-0 text-sm leading-snug font-medium underline-offset-4'

/** `item`'s description. */
export const gridListItemDescriptionClassName =
  'line-clamp-2 text-left text-sm leading-normal font-normal text-muted-foreground in-data-selected:text-foreground/80 dark:in-data-selected:text-muted-foreground [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary'

/** A check mark; in a `multiple` list, `checkbox`'s box. */
export const gridListItemIndicatorClassName =
  'group/grid-list-item-indicator flex size-4 shrink-0 items-center justify-center text-primary [&>svg]:size-3.5 in-data-multiple:rounded-[4px] in-data-multiple:border in-data-multiple:border-input in-data-multiple:text-primary-foreground in-data-multiple:shadow-xs dark:in-data-multiple:bg-input/30 in-data-multiple:data-selected:border-primary in-data-multiple:data-selected:bg-primary'

/** The indicator's lucide Check, shown while the row is selected (a `keepMounted` box stays). */
export const gridListItemIndicatorCheckClassName =
  'hidden group-data-selected/grid-list-item-indicator:block'

/** lucide's Grip Vertical: the row's only drag source while it is mounted. */
export const gridListItemHandleClassName =
  'flex shrink-0 cursor-grab items-center justify-center text-muted-foreground data-disabled:cursor-default data-dragging:cursor-grabbing [&>svg]:size-4'

export const gridListGroupClassName = 'flex flex-col gap-1'

/** `select`'s group label. */
export const gridListGroupLabelClassName = 'px-3 py-1.5 text-xs font-medium text-muted-foreground'

export const gridListEmptyClassName = 'py-6 text-center text-sm text-muted-foreground'
