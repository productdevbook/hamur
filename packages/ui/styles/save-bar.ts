export const saveBarBarClassName =
  'group/save-bar sticky bottom-[var(--sticky-offset,0px)] z-10 flex w-full flex-wrap items-center gap-2 rounded-xl border bg-card p-3 text-sm text-card-foreground shadow-sm data-hidden:hidden data-stuck:shadow-md data-failed:border-destructive data-pending:cursor-wait'

export const saveBarStatusClassName = 'sr-only'

export const saveBarSaveClassName =
  'inline-flex min-h-9 min-w-9 items-center justify-center rounded-md px-3 font-medium data-pending:cursor-wait focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:ring-2 focus-visible:ring-foreground bg-primary text-primary-foreground hover:underline data-failed:ring-2 data-failed:ring-destructive'

export const saveBarDiscardClassName =
  'inline-flex min-h-9 min-w-9 items-center justify-center rounded-md px-3 font-medium data-pending:cursor-wait focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:ring-2 focus-visible:ring-foreground border bg-background text-foreground hover:bg-muted'
