// No shadcn item: hamur's Tree, with its component ID as slug (docs/design/log/tree.md,
// decision 24; tree-research.md 5.11). Rows take `sidebar`'s item spacing and `select`'s accent;
// the row is indented by the `--tree-item-level` ItemContent writes, its focus ring drawn inset
// while its Item holds focus (the Item is the focused element), so a closing Group's
// `overflow-hidden` does not cut it. The chevron rotates under `data-expanded`; in a `multiple`
// tree the ItemIndicator is `checkbox`'s box, with a check or a dash.

export const treeClassName =
  'flex w-full min-w-0 flex-col gap-px text-sm outline-none data-disabled:opacity-50 data-[orientation=horizontal]:flex-row'

export const treeItemClassName =
  'group/tree-item flex min-w-0 flex-col gap-px outline-none data-moving:opacity-50'

/** The row: the indent is one step per level past the first. */
export const treeItemContentClassName =
  "relative flex h-8 w-full min-w-0 cursor-default items-center gap-1.5 rounded-md pr-2 pl-[calc((var(--tree-item-level,1)-1)*--spacing(5)+--spacing(2))] text-sm outline-hidden transition-[color,background-color,box-shadow] select-none hover:bg-muted [[role=treeitem]:focus-visible>&]:ring-2 [[role=treeitem]:focus-visible>&]:ring-ring/50 [[role=treeitem]:focus-visible>&]:ring-inset data-highlighted:bg-accent data-highlighted:text-accent-foreground data-selected:bg-primary/10 data-selected:font-medium data-selected:text-foreground data-selected:data-highlighted:bg-primary/15 data-active:font-medium data-active:text-primary data-disabled:pointer-events-none data-disabled:opacity-50 data-loading:cursor-progress data-load-error:text-destructive data-[drop-target=inside]:bg-primary/10 data-[drop-target=inside]:ring-2 data-[drop-target=inside]:ring-primary data-[drop-target=inside]:ring-inset data-[drop-target=before]:before:absolute data-[drop-target=before]:before:inset-x-1 data-[drop-target=before]:before:top-0 data-[drop-target=before]:before:h-0.5 data-[drop-target=before]:before:rounded-full data-[drop-target=before]:before:bg-primary data-[drop-target=after]:after:absolute data-[drop-target=after]:after:inset-x-1 data-[drop-target=after]:after:bottom-0 data-[drop-target=after]:after:h-0.5 data-[drop-target=after]:after:rounded-full data-[drop-target=after]:after:bg-primary forced-colors:data-selected:outline-1 forced-colors:data-selected:-outline-offset-1 forced-colors:data-selected:outline-solid forced-colors:[[role=treeitem]:focus-visible>&]:outline-2 forced-colors:[[role=treeitem]:focus-visible>&]:-outline-offset-2 forced-colors:[[role=treeitem]:focus-visible>&]:outline-solid [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

/** lucide's Chevron Right, turned down while open (and mirrored right to left). */
export const treeItemToggleClassName =
  'flex size-4 shrink-0 items-center justify-center text-muted-foreground data-leaf:invisible data-loading:motion-safe:animate-pulse [&>svg]:transition-[rotate] [&>svg]:duration-150 motion-reduce:[&>svg]:transition-none rtl:[&>svg]:-scale-x-100 data-expanded:[&>svg]:rotate-90 rtl:data-expanded:[&>svg]:-rotate-90'

/** A check mark; in a `multiple` (or `cascade`) tree, `checkbox`'s box. */
export const treeItemIndicatorClassName =
  'group/tree-item-indicator flex size-4 shrink-0 items-center justify-center text-primary [&>svg]:size-3.5 in-data-multiple:rounded-[4px] in-data-multiple:border in-data-multiple:border-input in-data-multiple:text-primary-foreground in-data-multiple:shadow-xs dark:in-data-multiple:bg-input/30 in-data-multiple:data-checked:border-primary in-data-multiple:data-checked:bg-primary in-data-multiple:data-indeterminate:border-primary in-data-multiple:data-indeterminate:bg-primary in-data-multiple:data-selected:border-primary in-data-multiple:data-selected:bg-primary'

/** The indicator's lucide Check, shown while the item is selected or checked. */
export const treeItemIndicatorCheckClassName =
  'hidden group-data-checked/tree-item-indicator:block group-data-selected/tree-item-indicator:block'

/** The indicator's lucide Minus, shown while some of the item's descendants are checked. */
export const treeItemIndicatorMixedClassName =
  'hidden group-data-indeterminate/tree-item-indicator:block'

export const treeItemTextClassName = 'min-w-0 flex-1 truncate'

/** Animated by the collapsible panel's `--tree-group-height`. */
export const treeGroupClassName =
  'flex h-(--tree-group-height) flex-col gap-px overflow-hidden transition-[height] duration-150 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none'

export const treeEmptyClassName = 'py-6 text-center text-sm text-muted-foreground'
