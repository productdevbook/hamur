export const repeaterClassName = 'flex w-full flex-wrap gap-2 text-sm'

export const repeaterListClassName =
  'flex w-full flex-col gap-2 data-[orientation=horizontal]:flex-row'

export const repeaterItemClassName =
  'relative flex min-w-0 items-center gap-1 rounded-md border bg-background p-1.5 [transform:translate(var(--sortable-item-translate-x,0),var(--sortable-item-translate-y,0))] data-dragging:z-10 data-dragging:shadow-md data-grabbed:outline-2 data-grabbed:outline-ring data-removed:hidden'

export const repeaterAddClassName = 'motion-reduce:transition-none data-disabled:opacity-50'

export const repeaterRemoveClassName = 'motion-reduce:transition-none data-disabled:opacity-50'

export const repeaterHandleClassName =
  'cursor-grab data-dragging:cursor-grabbing motion-reduce:transition-none data-disabled:opacity-50'

export const repeaterMoveButtonClassName = 'motion-reduce:transition-none data-disabled:opacity-50'

export const repeaterUndoClassName =
  '[&[hidden]]:hidden motion-reduce:transition-none data-disabled:opacity-50'
