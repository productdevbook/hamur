// No shadcn item: hamur's Tags Input, with its component ID as slug
// (docs/design/log/tags-input.md, decision 51). The Root is `input`'s box around the list of tags
// and the Input; a tag is a chip whose remove button is `button`'s `icon-xs`, 24 by 24 CSS pixels
// (WCAG 2.5.8). A disabled tag is dashed and unfilled, so it differs by its shape and not by color
// only (WCAG 1.4.1). Focus on a tag rings its chip; focus in the Input rings the box.

export const tagsInputClassName =
  'group/tags-input flex min-h-9 w-full min-w-0 flex-wrap items-center gap-1 rounded-md border border-input bg-transparent px-1 py-[3px] text-sm shadow-xs transition-[color,box-shadow] has-[[data-slot=tags-input-input]:focus-visible]:border-ring has-[[data-slot=tags-input-input]:focus-visible]:ring-3 has-[[data-slot=tags-input-input]:focus-visible]:ring-ring/50 has-aria-invalid:border-destructive has-aria-invalid:ring-3 has-aria-invalid:ring-destructive/20 data-invalid:border-destructive data-invalid:ring-3 data-invalid:ring-destructive/20 data-disabled:cursor-not-allowed data-disabled:opacity-50 dark:bg-input/30 dark:has-aria-invalid:border-destructive/50 dark:has-aria-invalid:ring-destructive/40 dark:data-invalid:border-destructive/50 dark:data-invalid:ring-destructive/40'

/** The tags, wrapping inside the box; gone while there are none. */
export const tagsInputListClassName =
  'flex max-w-full min-w-0 flex-wrap items-center gap-1 outline-none data-empty:hidden'

/** The focused row: it draws nothing, its chip (the TagContent) draws the ring. */
export const tagsInputTagClassName =
  'group/tags-input-tag flex max-w-full min-w-0 rounded-sm outline-none data-dragging:opacity-50 data-moving:opacity-50'

/** The chip: filled, dashed and unfilled while disabled, the drop line beside it while moving. */
export const tagsInputTagContentClassName =
  'relative flex h-7 max-w-full min-w-0 items-center gap-0.5 rounded-sm border border-transparent bg-secondary px-2 text-xs font-medium whitespace-nowrap text-secondary-foreground transition-[color,background-color,border-color,box-shadow] has-data-[slot=tags-input-tag-remove]:pe-px data-disabled:border-dashed data-disabled:border-input data-disabled:bg-transparent data-disabled:text-muted-foreground data-editing:border-ring data-editing:bg-background data-editing:ring-3 data-editing:ring-ring/50 [[role=row]:focus-visible>&]:border-ring [[role=row]:focus-visible>&]:ring-3 [[role=row]:focus-visible>&]:ring-ring/50 data-drop-target:after:absolute data-drop-target:after:inset-y-0.5 data-drop-target:after:w-0.5 data-drop-target:after:rounded-full data-drop-target:after:bg-primary data-[drop-target=after]:after:-end-[3px] data-[drop-target=before]:after:-start-[3px] forced-colors:[[role=row]:focus-visible>&]:outline-2 forced-colors:[[role=row]:focus-visible>&]:outline-solid'

export const tagsInputTagTextClassName = 'min-w-0 truncate'

/** `button`'s ghost `icon-xs` at the chip's end, dimmed while it removes nothing. */
export const tagsInputTagRemoveClassName =
  'rounded-[min(var(--radius-sm),6px)] text-muted-foreground hover:text-foreground aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-transparent'

/** The text of a tag being edited, as wide as its text where the browser sizes fields to content. */
export const tagsInputTagEditInputClassName =
  'h-full max-w-40 min-w-8 bg-transparent p-0 text-xs font-medium outline-none field-sizing-content'

export const tagsInputInputClassName =
  'h-7 min-w-16 flex-1 bg-transparent px-1.5 text-base outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed read-only:cursor-default md:text-sm'

/** A ghost icon button at the box's end; it fades in and out with the tags. */
export const tagsInputClearClassName =
  'ms-auto text-muted-foreground data-disabled:cursor-not-allowed data-disabled:opacity-50 data-ending-style:opacity-0 data-starting-style:opacity-0'
