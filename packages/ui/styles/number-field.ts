// Base UI's Number Field has no shadcn counterpart, so it takes Base UI's ID as its slug (BN-331,
// question 10). Its parts follow Base UI's hero demo (a scrub area over the label, then decrement,
// input and increment in one group); its classes are base-vega's neighbours: the group is
// `input-group`'s box (border, height, radius, focus ring and `aria-invalid` ring of `input`),
// the input is `input`'s text with `input-group-control`'s reset, the steppers are ghost
// `button`s (`hover:bg-muted`) split from the input by a border.

export const numberFieldClassName = 'flex flex-col items-start gap-2'

export const numberFieldGroupClassName =
  'relative flex h-9 w-full min-w-0 items-stretch overflow-hidden rounded-md border border-input shadow-xs transition-[color,box-shadow] outline-none has-[[data-slot=number-field-input]:focus-visible]:border-ring has-[[data-slot=number-field-input]:focus-visible]:ring-3 has-[[data-slot=number-field-input]:focus-visible]:ring-ring/50 has-aria-invalid:border-destructive has-aria-invalid:ring-3 has-aria-invalid:ring-destructive/20 data-disabled:opacity-50 dark:bg-input/30 dark:has-aria-invalid:border-destructive/50 dark:has-aria-invalid:ring-destructive/40'

export const numberFieldInputClassName =
  'w-full min-w-0 flex-1 bg-transparent px-2.5 py-1 text-center text-base tabular-nums outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed md:text-sm'

/** Both steppers: a ghost button the height of the group. */
export const numberFieldButtonClassName =
  "flex w-9 shrink-0 items-center justify-center text-muted-foreground transition-colors outline-none select-none hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:text-foreground disabled:pointer-events-none disabled:opacity-50 dark:hover:bg-muted/50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

export const numberFieldDecrementClassName = 'border-r border-input'

export const numberFieldIncrementClassName = 'border-l border-input'

export const numberFieldScrubAreaClassName =
  'flex cursor-ew-resize items-center gap-2 text-sm leading-none font-medium select-none'

export const numberFieldScrubAreaCursorClassName = 'drop-shadow-[0_1px_1px_#0008] filter'
