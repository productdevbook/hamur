// No shadcn item: hamur's JSON Tree View, with its component ID as slug. Rows follow `tree`'s,
// indented by the `--tree-item-level` the row writes, in a monospace face; each value type has its
// own hue (at least 4.5:1 in both modes), and the type is also readable in the text itself
// (quotes, `null`, `{…}`), so color never carries it alone.

export const jsonTreeViewClassName =
  'w-full min-w-0 rounded-md border bg-card p-1 font-mono text-[13px] text-card-foreground outline-none **:[mark]:rounded-xs **:[mark]:bg-yellow-200 **:[mark]:text-foreground dark:**:[mark]:bg-yellow-500/40 data-empty:p-3 data-empty:font-sans data-empty:text-sm data-empty:text-foreground/70 forced-colors:**:[mark]:bg-[Mark] forced-colors:**:[mark]:text-[MarkText]'

export const jsonTreeViewItemClassName =
  'group/json-tree-view-item flex min-w-0 flex-col outline-none'

export const jsonTreeViewItemContentClassName =
  'relative flex h-7 w-full min-w-0 cursor-default items-center gap-1 rounded-sm pr-2 pl-[calc((var(--tree-item-level,1)-1)*--spacing(4)+--spacing(1))] whitespace-nowrap outline-hidden select-none hover:bg-muted/50 data-highlighted:bg-accent data-highlighted:text-accent-foreground [[role=treeitem]:focus-visible>&]:ring-2 [[role=treeitem]:focus-visible>&]:ring-ring [[role=treeitem]:focus-visible>&]:ring-inset forced-colors:[[role=treeitem]:focus-visible>&]:outline-2 forced-colors:[[role=treeitem]:focus-visible>&]:-outline-offset-2 forced-colors:[[role=treeitem]:focus-visible>&]:outline-solid [&_svg]:pointer-events-none [&_svg]:shrink-0'

/** lucide's Chevron Right, turned down while open (and mirrored right to left). */
export const jsonTreeViewItemToggleClassName =
  'flex size-4 shrink-0 items-center justify-center text-foreground/70 data-leaf:invisible [&>svg]:size-4 [&>svg]:transition-[rotate] [&>svg]:duration-150 motion-reduce:[&>svg]:transition-none rtl:[&>svg]:-scale-x-100 data-expanded:[&>svg]:rotate-90 rtl:data-expanded:[&>svg]:-rotate-90'

export const jsonTreeViewKeyClassName =
  'text-sky-700 dark:text-sky-300 data-[type=range]:text-foreground/70 data-[type=range]:italic'

export const jsonTreeViewValueClassName =
  'data-[type=array]:text-foreground/70 data-[type=bigint]:text-orange-700 data-[type=boolean]:text-fuchsia-700 data-[type=circular]:text-red-700 data-[type=circular]:underline data-[type=date]:text-cyan-700 data-[type=null]:text-foreground/70 data-[type=null]:italic data-[type=number]:text-amber-700 data-[type=object]:text-foreground/70 data-[type=string]:text-emerald-700 data-[type=undefined]:text-foreground/70 data-[type=undefined]:italic dark:data-[type=bigint]:text-orange-300 dark:data-[type=boolean]:text-fuchsia-300 dark:data-[type=circular]:text-red-300 dark:data-[type=date]:text-cyan-300 dark:data-[type=number]:text-amber-300 dark:data-[type=string]:text-emerald-300'

export const jsonTreeViewCountClassName = 'ms-1 font-sans text-xs text-foreground/70'

/** Animated by the collapsible panel's `--tree-group-height`. */
export const jsonTreeViewGroupClassName =
  'flex h-(--tree-group-height) flex-col overflow-hidden transition-[height] duration-150 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none'
