// No shadcn item: hamur's Stepper, with its component ID as slug
// (docs/design/log/stepper.md, decision 42). Horizontal steps sit in a row joined by their
// Separators; vertical steps stack with the Separator as a line under the indicator and a Panel
// inside the Item indented to the title. The indicator's number is a CSS counter the List resets
// and each Item increments, so it needs no state; a completed step shows a check and an invalid one
// an X, so the states differ by icon and not by color only (WCAG 1.4.1).

export const stepperClassName = 'group/stepper flex w-full flex-col gap-6 text-sm'

export const stepperListClassName =
  'flex w-full [counter-reset:stepper] data-[orientation=horizontal]:items-center data-[orientation=horizontal]:gap-3 data-[orientation=vertical]:flex-col'

export const stepperItemClassName =
  'group/stepper-item relative flex min-w-0 [counter-increment:stepper] data-[orientation=horizontal]:flex-1 data-[orientation=horizontal]:items-center data-[orientation=horizontal]:gap-3 data-[orientation=horizontal]:last:flex-none data-[orientation=vertical]:flex-col data-[orientation=vertical]:pb-6 data-[orientation=vertical]:last:pb-0'

/** The indicator beside the title and the description below it; the ring has room in its margin. */
export const stepperTriggerClassName =
  'group/stepper-trigger -m-1 grid shrink-0 grid-cols-[auto_1fr] items-center gap-x-3 gap-y-0.5 rounded-md p-1 text-start outline-none transition-[color,box-shadow] focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-disabled:cursor-not-allowed data-disabled:opacity-50 data-[orientation=vertical]:self-start [&_svg]:pointer-events-none'

/** A circle: outlined and ringed while current, filled `primary` once completed, `destructive` while invalid. */
export const stepperIndicatorClassName =
  'row-span-2 flex size-8 shrink-0 items-center justify-center rounded-full border border-input bg-background text-sm font-medium text-muted-foreground tabular-nums transition-[color,background-color,border-color,box-shadow] data-current:ring-[3px] data-current:ring-primary/20 data-current:not-data-completed:not-data-invalid:border-primary data-current:not-data-completed:not-data-invalid:text-foreground data-completed:not-data-invalid:border-primary data-completed:not-data-invalid:bg-primary data-completed:not-data-invalid:text-primary-foreground data-invalid:border-destructive data-invalid:bg-destructive data-invalid:text-white data-current:data-invalid:ring-destructive/20 forced-colors:data-current:outline-2 forced-colors:data-current:outline-offset-2 forced-colors:data-current:outline-solid [&>svg]:size-4'

/** The step's 1-based position, from the List's counter; hidden once a check or an X stands in. */
export const stepperIndicatorNumberClassName =
  'before:content-[counter(stepper)] [[data-completed]>&]:hidden [[data-invalid]>&]:hidden'

/** lucide's Check, shown on a completed step that is not invalid. */
export const stepperIndicatorCheckClassName =
  'hidden [[data-completed]:not([data-invalid])>&]:block'

/** lucide's X, shown on an invalid step. */
export const stepperIndicatorErrorClassName = 'hidden [[data-invalid]>&]:block'

export const stepperTitleClassName =
  'col-start-2 min-w-0 text-sm leading-snug font-medium text-foreground data-unreachable:not-data-invalid:text-muted-foreground data-invalid:text-destructive'

export const stepperDescriptionClassName =
  'col-start-2 min-w-0 text-xs leading-normal text-muted-foreground'

/** A line after the step: across the row when horizontal, down from the indicator when vertical. */
export const stepperSeparatorClassName =
  'bg-border transition-colors data-completed:bg-primary data-[orientation=horizontal]:h-px data-[orientation=horizontal]:min-w-6 data-[orientation=horizontal]:flex-1 data-[orientation=vertical]:absolute data-[orientation=vertical]:start-[calc(--spacing(4)-0.5px)] data-[orientation=vertical]:top-10 data-[orientation=vertical]:bottom-2 data-[orientation=vertical]:w-px'

/** Indented to the title when it sits inside its Item. */
export const stepperPanelClassName =
  'flex-1 text-sm outline-none in-data-[slot=stepper-item]:ps-11 in-data-[slot=stepper-item]:pt-3'

/** Previous and Next over `buttonVariants`: dimmed at their bound, where they stay focusable. */
export const stepperNavigationClassName =
  'data-disabled:cursor-not-allowed data-disabled:opacity-50'

export const stepperValueClassName = 'text-sm text-muted-foreground tabular-nums'
