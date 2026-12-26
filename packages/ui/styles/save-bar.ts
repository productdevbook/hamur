export const saveBarBarClassName =
  'group/save-bar sticky bottom-[var(--sticky-offset,0px)] z-10 flex w-full flex-wrap items-center gap-2 rounded-xl border bg-card p-3 text-sm text-card-foreground shadow-sm data-hidden:hidden data-stuck:shadow-md data-failed:border-destructive data-pending:cursor-wait'

export const saveBarStatusClassName = 'sr-only'

export const saveBarSaveClassName =
  'data-pending:cursor-wait data-failed:ring-2 data-failed:ring-destructive motion-reduce:transition-none'

export const saveBarDiscardClassName = 'data-pending:cursor-wait motion-reduce:transition-none'
