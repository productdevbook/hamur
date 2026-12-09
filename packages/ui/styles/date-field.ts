// No shadcn item: hamur's own Date Field, with its component ID as slug (docs/design/log/date-field.md).
// The box is `input`'s (border, height, radius, focus ring and invalid ring), its segments the text
// inside it, the focused one filled as a menu item is.

export const dateFieldClassName =
  'flex h-9 w-fit max-w-full min-w-0 items-center rounded-md border border-input px-2 shadow-xs transition-[color,box-shadow] outline-none data-focused:border-ring data-focused:ring-3 data-focused:ring-ring/50 data-invalid:border-destructive data-invalid:ring-3 data-invalid:ring-destructive/20 data-invalid:data-focused:border-destructive data-invalid:data-focused:ring-destructive/20 data-disabled:cursor-not-allowed data-disabled:opacity-50 dark:bg-input/30 dark:data-invalid:border-destructive/50 dark:data-invalid:ring-destructive/40 dark:data-invalid:data-focused:border-destructive/50 dark:data-invalid:data-focused:ring-destructive/40'

/** The segments' row; a literal between them is a muted `span`. */
export const dateFieldInputClassName = 'flex min-w-0 items-center'

/** One editable segment is an `input` as wide as its digits; its placeholder is the dimmed text. */
export const dateFieldSegmentClassName =
  'h-7 w-[calc(2ch+--spacing(1))] min-w-0 rounded-sm bg-transparent px-0.5 py-0 text-center text-base tabular-nums caret-transparent outline-none selection:bg-transparent placeholder:text-muted-foreground read-only:cursor-default focus:bg-accent focus:text-accent-foreground focus:placeholder:text-accent-foreground disabled:cursor-not-allowed data-placeholder:text-muted-foreground data-invalid:text-destructive data-invalid:underline data-invalid:decoration-dashed data-invalid:underline-offset-4 data-[type=dayPeriod]:w-[calc(3ch+--spacing(1))] data-[type=literal]:w-auto data-[type=literal]:px-0 data-[type=literal]:text-muted-foreground data-[type=millisecond]:w-[calc(3ch+--spacing(1))] data-[type=year]:w-[calc(4ch+--spacing(1))] md:text-sm'

/** A ghost icon button at the box's end, hidden while no segment has a value. */
export const dateFieldClearClassName =
  'ms-auto -me-1.5 size-6 text-muted-foreground data-empty:invisible'
