// No shadcn item: hamur's Tag Group, with its component ID as slug
// (docs/design/log/tags-input.md, decision 51). Its chips are `tags-input`'s, copied, as a style
// module imports only `cva`. A selected tag is outlined in `primary` and shows lucide's Check, a
// disabled one is dashed and unfilled, so both differ by more than color (WCAG 1.4.1); the remove
// button is `button`'s `icon-xs`, 24 by 24 CSS pixels (WCAG 2.5.8).

export const tagGroupClassName =
  'group/tag-group flex w-full min-w-0 flex-wrap items-center gap-1.5 text-sm outline-none data-disabled:opacity-50'

/** The focused row: it draws nothing, its chip (the TagContent) draws the ring. */
export const tagGroupTagClassName =
  'group/tag-group-tag flex max-w-full min-w-0 rounded-sm outline-none data-dragging:opacity-50 data-moving:opacity-50'

/** The chip: filled; outlined with a check while selected; dashed and unfilled while disabled. */
export const tagGroupTagContentClassName =
  'relative flex h-7 max-w-full min-w-0 items-center gap-1 rounded-sm border border-transparent bg-secondary px-2 text-xs font-medium whitespace-nowrap text-secondary-foreground transition-[color,background-color,border-color,box-shadow] has-data-[slot=tag-group-tag-remove]:pe-px [[aria-selected]>&]:cursor-pointer [[aria-selected]>&]:hover:bg-secondary/70 data-selected:border-primary data-selected:bg-primary/10 data-selected:text-foreground [[aria-selected]>&]:data-selected:hover:bg-primary/15 data-disabled:cursor-not-allowed data-disabled:border-dashed data-disabled:border-input data-disabled:bg-transparent data-disabled:text-muted-foreground [[aria-selected]>&]:data-disabled:hover:bg-transparent [[role=row]:focus-visible>&]:border-ring [[role=row]:focus-visible>&]:ring-3 [[role=row]:focus-visible>&]:ring-ring/50 data-drop-target:after:absolute data-drop-target:after:inset-y-0.5 data-drop-target:after:w-0.5 data-drop-target:after:rounded-full data-drop-target:after:bg-primary data-[drop-target=after]:after:-end-[3.5px] data-[drop-target=before]:after:-start-[3.5px] forced-colors:data-selected:outline-1 forced-colors:data-selected:-outline-offset-1 forced-colors:data-selected:outline-solid forced-colors:[[role=row]:focus-visible>&]:outline-2 forced-colors:[[role=row]:focus-visible>&]:outline-solid'

/** lucide's Check before the text, shown while the tag is selected. */
export const tagGroupTagCheckClassName =
  'pointer-events-none hidden size-3.5 shrink-0 -ms-0.5 [[data-selected]>&]:block'

export const tagGroupTagTextClassName = 'min-w-0 truncate'

/** `button`'s ghost `icon-xs` at the chip's end, dimmed while it removes nothing. */
export const tagGroupTagRemoveClassName =
  'rounded-[min(var(--radius-sm),6px)] text-muted-foreground hover:text-foreground aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-transparent'

export const tagGroupEmptyClassName = 'text-sm text-muted-foreground'
