export const swipeActionsClassName =
  'relative isolate w-full overflow-clip rounded-lg border bg-muted'

export const swipeActionsContentClassName =
  'relative z-10 flex min-h-14 items-center justify-between gap-2 bg-background px-3 py-2 text-sm text-foreground [translate:var(--swipe-actions-offset,0)_0] motion-safe:transition-transform data-swiping:transition-none'

export const swipeActionsActionsClassName =
  'absolute inset-y-0 flex items-stretch data-[side=start]:start-0 data-[side=end]:end-0'

export const swipeActionsActionClassName =
  'h-full rounded-none focus-visible:ring-inset motion-reduce:transition-none data-full-swipe:underline'

export const swipeActionsTriggerClassName = 'motion-reduce:transition-none data-open:bg-accent'
