// No shadcn item: hamur's Treegrid, with its component ID as slug. The table parts take `table`'s
// classes, the row header is indented by the `--treegrid-row-level` it writes, the toggle is
// `tree`'s chevron in a 24px target, the checkboxes are `checkbox`'s box (a dash while mixed) and
// the sort trigger a ghost `buttonVariants` button. Focus sits on a row, then on its cells, and its
// outline is drawn inside the cell so the table's edge does not clip it.

export const treegridClassName = 'w-full caption-top border-collapse text-sm'

export const treegridCaptionClassName = 'pb-2 text-start text-sm font-medium text-foreground'

export const treegridHeaderClassName = '[&_tr]:border-b'

export const treegridBodyClassName = '[&_tr:last-child]:border-0'

export const treegridFooterClassName = 'border-t bg-muted/50 font-medium [&>tr]:last:border-b-0'

export const treegridRowClassName =
  'border-b outline-none transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-highlighted:bg-muted/50 data-selected:bg-muted data-disabled:opacity-50 data-loading:cursor-progress data-load-error:text-destructive forced-colors:focus-visible:outline-[Highlight] forced-colors:data-selected:outline-1 forced-colors:data-selected:-outline-offset-1 forced-colors:data-selected:outline-solid'

export const treegridColumnHeaderClassName =
  'h-10 px-2 text-start align-middle font-medium whitespace-nowrap text-foreground data-highlighted:bg-muted/50 outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring forced-colors:focus-visible:outline-[Highlight]'

/** The cell that names its row: it holds the toggle and the checkbox, indented by level. */
export const treegridRowHeaderClassName =
  'p-2 ps-[calc((var(--treegrid-row-level,1)-1)*--spacing(5)+--spacing(2))] text-start align-middle font-normal whitespace-nowrap outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring forced-colors:focus-visible:outline-[Highlight]'

export const treegridCellClassName =
  'p-2 align-middle whitespace-nowrap outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring forced-colors:focus-visible:outline-[Highlight]'

/** The one cell of the "no rows" row. */
export const treegridEmptyClassName = 'text-center text-sm text-muted-foreground [&>td]:py-6'

/** lucide's Chevron Right in a 24px target, turned down while open (and mirrored right to left). */
export const treegridRowToggleClassName =
  'inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground data-leaf:invisible data-loading:motion-safe:animate-pulse [&>svg]:size-4 [&>svg]:transition-[rotate] [&>svg]:duration-150 motion-reduce:[&>svg]:transition-none rtl:[&>svg]:-scale-x-100 data-expanded:[&>svg]:rotate-90 rtl:data-expanded:[&>svg]:-rotate-90'

/** `checkbox`'s box, 16px with a 24px target, filled while checked or mixed. */
export const treegridCheckboxClassName =
  'relative inline-flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-foreground/50 text-primary-foreground shadow-xs outline-none transition-shadow after:absolute after:-inset-1 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:border-primary data-checked:bg-primary data-indeterminate:border-primary data-indeterminate:bg-primary data-disabled:cursor-not-allowed data-disabled:opacity-50 dark:bg-input/30 dark:data-checked:bg-primary dark:data-indeterminate:bg-primary forced-colors:data-checked:bg-[Highlight] forced-colors:data-indeterminate:bg-[Highlight]'

export const treegridCheckboxIndicatorClassName =
  'group/treegrid-checkbox-indicator grid place-content-center text-current [&>svg]:size-3.5'

/** lucide's Check, hidden while the box is mixed. */
export const treegridCheckboxCheckClassName =
  'group-data-indeterminate/treegrid-checkbox-indicator:hidden'

/** lucide's Minus, shown while the box is mixed. */
export const treegridCheckboxMinusClassName =
  'hidden group-data-indeterminate/treegrid-checkbox-indicator:block'

/** The sort trigger, a ghost `sm` button drawn at the header's start edge. */
export const treegridSortTriggerClassName = '-ms-3 h-8'

export const treegridSortIndicatorClassName = 'inline-flex size-4 items-center justify-center'

/** lucide's ChevronsUpDown, shown while the column is not the sorted one. */
export const treegridSortUnsortedClassName = 'in-data-sort-direction:hidden'

/** lucide's ArrowUp, shown while the column is sorted ascending. */
export const treegridSortAscendingClassName = 'hidden in-data-[sort-direction=ascending]:block'

/** lucide's ArrowDown, shown while the column is sorted descending. */
export const treegridSortDescendingClassName = 'hidden in-data-[sort-direction=descending]:block'
