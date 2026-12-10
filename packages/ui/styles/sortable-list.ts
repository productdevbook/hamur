export const sortableListClassName = 'w-full'

export const sortableListListClassName =
  'flex flex-col gap-1 data-[orientation=horizontal]:flex-row data-[orientation=grid]:grid data-[orientation=grid]:grid-cols-[repeat(auto-fill,minmax(8rem,1fr))]'

export const sortableListItemClassName =
  'relative flex items-center gap-2 rounded-md border bg-background px-2 py-1.5 [transform:translate(var(--sortable-item-translate-x,0),var(--sortable-item-translate-y,0))] in-data-[sorting]:not-data-[dragging]:transition-transform data-dragging:z-10 data-dragging:shadow-md data-dragging:ring-1 data-dragging:ring-ring/30 data-grabbed:outline-2 data-grabbed:outline-ring'

export const sortableListHandleClassName =
  'cursor-grab text-muted-foreground data-dragging:cursor-grabbing aria-disabled:opacity-50'

export const sortableListMoveButtonClassName = 'text-muted-foreground aria-disabled:opacity-50'

export const sortableListIconClassName = 'size-4'

export const sortableListVerticalIconClassName = 'in-data-[orientation=horizontal]:hidden'

export const sortableListHorizontalIconClassName = 'hidden in-data-[orientation=horizontal]:block'

export const sortableListMoveHorizontalIconClassName =
  'hidden in-data-[orientation=horizontal]:block rtl:-scale-x-100'
