// hamur's own Scheduler (docs/design/log/scheduler.md, decision 63, row 80): no shadcn item,
// so the look is the calendar's and the table's (border, muted, accent for a selection, primary for
// the events, ring for focus). The time grid is the default; the all-day row (`data-all-day`
// events, the GridHeader's slots), the month grid and the agenda (`data-view` on the Root and the
// Grid) override it. Events, handles and the Placeholder are placed by the segment's CSS variables.

export const schedulerClassName =
  'group/scheduler flex w-full flex-col gap-3 text-sm [--scheduler-gutter:--spacing(16)] [--scheduler-slot-height:--spacing(8)]'

export const schedulerHeadingClassName = 'text-base leading-none font-medium'

/** PrevButton, NextButton and TodayButton: `buttonVariants` plus these. */
export const schedulerNavigationButtonClassName =
  'aria-disabled:pointer-events-none aria-disabled:opacity-50'

/** Lucide's ChevronLeft and ChevronRight, turned in right-to-left text. */
export const schedulerNavigationIconClassName = 'rtl:rotate-180'

export const schedulerGridClassName =
  'relative isolate w-full scroll-pt-20 overflow-auto rounded-lg border bg-background aria-disabled:opacity-50'

export const schedulerGridHeaderClassName = 'sticky top-0 z-40 border-b bg-background'

export const schedulerGridBodyClassName = 'relative'

export const schedulerGridRowClassName = 'flex border-b last:border-b-0'

/** A day's or a weekday's header; the empty corner (no `abbr`) is as wide as the row headers. */
export const schedulerHeaderCellClassName =
  'flex min-w-0 flex-1 basis-0 items-center justify-center border-s px-1 py-2 text-xs font-normal text-muted-foreground select-none first:border-s-0 data-today:font-medium data-today:text-foreground [&:not([abbr])]:w-(--scheduler-gutter) [&:not([abbr])]:flex-none'

export const schedulerRowHeaderClassName =
  'flex w-(--scheduler-gutter) shrink-0 items-start justify-end px-2 pt-1 text-xs leading-none text-muted-foreground tabular-nums select-none in-data-[slot=scheduler-grid-header]:items-center in-data-[slot=scheduler-grid-header]:pt-0'

/** A timed slot; the all-day cells and the month's day cells grow with their events. */
export const schedulerSlotClassName =
  'relative h-(--scheduler-slot-height) min-w-0 flex-1 basis-0 border-s outline-none select-none first:border-s-0 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset data-weekend:bg-muted/30 data-outside-month:bg-muted/50 data-outside-month:text-muted-foreground data-unavailable:bg-muted data-preview:bg-accent data-selected:bg-accent in-data-[slot=scheduler-grid-header]:flex in-data-[slot=scheduler-grid-header]:h-auto in-data-[slot=scheduler-grid-header]:min-h-8 in-data-[slot=scheduler-grid-header]:flex-col in-data-[slot=scheduler-grid-header]:gap-0.5 in-data-[slot=scheduler-grid-header]:p-0.5 in-data-[view=month]:flex in-data-[view=month]:h-auto in-data-[view=month]:min-h-24 in-data-[view=month]:flex-col in-data-[view=month]:gap-0.5 in-data-[view=month]:p-1'

/** A timed segment's box in its day column; a chip in the all-day row, the month and the agenda. */
export const schedulerEventClassName =
  'absolute start-[calc(var(--scheduler-event-column)/var(--scheduler-event-columns)*100%)] top-[calc(var(--scheduler-event-offset)*100%)] z-10 flex h-[calc(var(--scheduler-event-span)*100%)] min-h-5 w-[calc(100%/var(--scheduler-event-columns))] flex-col overflow-hidden rounded-md border border-background bg-primary px-1.5 py-1 text-start text-xs leading-tight font-medium text-primary-foreground outline-none select-none focus-visible:z-20 focus-visible:ring-3 focus-visible:ring-ring/50 aria-disabled:opacity-50 data-clipped-end:rounded-b-none data-clipped-start:rounded-t-none data-moving:opacity-50 data-past:bg-primary/85 data-resizing:opacity-50 data-all-day:static data-all-day:h-auto data-all-day:w-auto data-all-day:py-0.5 in-data-[view=agenda]:static in-data-[view=agenda]:h-auto in-data-[view=agenda]:w-auto in-data-[view=agenda]:px-3 in-data-[view=agenda]:py-2 in-data-[view=agenda]:text-sm in-data-[view=month]:static in-data-[view=month]:h-auto in-data-[view=month]:w-auto in-data-[view=month]:py-0.5'

/** A grip at the inline end of the event's top edge, shown while the event is hovered or focused. */
export const schedulerMoveHandleClassName =
  'absolute start-[calc((var(--scheduler-event-column)_+_1)/var(--scheduler-event-columns)*100%_-_1.25rem_-_2px)] top-[calc(var(--scheduler-event-offset)*100%_+_2px)] z-20 flex size-5 cursor-grab touch-none items-center justify-center rounded-sm text-primary-foreground opacity-0 outline-none hover:bg-primary-foreground/20 focus-visible:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:cursor-not-allowed data-focused:opacity-100 data-grabbed:cursor-grabbing data-grabbed:bg-primary-foreground/20 data-grabbed:opacity-100 data-hovered:opacity-100 data-disabled:[&_svg]:opacity-50'

export const schedulerMoveHandleIconClassName = 'size-3.5'

/** A bar across the event's top (`start`) or bottom (`end`) edge with a pill in its middle. */
export const schedulerResizeHandleClassName =
  'absolute start-[calc(var(--scheduler-event-column)/var(--scheduler-event-columns)*100%)] z-20 h-2 w-[calc(100%/var(--scheduler-event-columns))] cursor-ns-resize touch-none rounded-sm opacity-0 outline-none after:absolute after:inset-x-0 after:top-1/2 after:mx-auto after:h-1 after:w-6 after:-translate-y-1/2 after:rounded-full after:bg-primary-foreground/70 focus-visible:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:cursor-not-allowed data-disabled:after:opacity-50 data-focused:opacity-100 data-grabbed:opacity-100 data-hovered:opacity-100 data-[edge=end]:top-[calc((var(--scheduler-event-offset)_+_var(--scheduler-event-span))*100%_-_0.5rem)] data-[edge=start]:top-[calc(var(--scheduler-event-offset)*100%)]'

export const schedulerPlaceholderClassName =
  'pointer-events-none absolute inset-x-0 top-[calc(var(--scheduler-event-offset)*100%)] z-30 h-[calc(var(--scheduler-event-span)*100%)] rounded-md border-2 border-dashed border-primary bg-primary/10 data-invalid:border-destructive data-invalid:bg-destructive/10 data-[kind=select]:border-solid data-[kind=select]:border-ring data-[kind=select]:bg-ring/10'

export const schedulerNowIndicatorClassName =
  'pointer-events-none absolute inset-x-0 top-[calc(var(--scheduler-now-offset)*var(--scheduler-slot-count)*100%)] z-20 h-0.5 -translate-y-1/2 bg-destructive before:absolute before:-start-1 before:top-1/2 before:size-2 before:-translate-y-1/2 before:rounded-full before:bg-destructive'

export const schedulerMoreButtonClassName =
  'inline-flex h-5 w-fit shrink-0 items-center rounded-sm px-1 text-xs font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50'

export const schedulerAgendaClassName = 'flex w-full flex-col gap-4'

export const schedulerAgendaDayClassName =
  'flex flex-col gap-2 border-b pb-4 last:border-b-0 last:pb-0'

export const schedulerAgendaHeadingClassName = 'text-sm leading-none font-medium'

export const schedulerEmptyClassName =
  'flex min-h-24 items-center justify-center rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground'
