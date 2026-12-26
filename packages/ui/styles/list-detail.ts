export const listDetailClassName =
  '@container/list-detail group/list-detail flex w-full rounded-xl border bg-card text-sm text-card-foreground shadow-sm'

export const listDetailListClassName =
  'flex min-w-0 flex-1 flex-col gap-1 p-2 @max-sm/list-detail:group-data-[view=detail]/list-detail:hidden @sm/list-detail:border-e'

export const listDetailItemClassName =
  'min-h-10 rounded-md px-3 text-start hover:bg-accent data-selected:bg-primary data-selected:font-medium data-selected:text-primary-foreground data-disabled:cursor-not-allowed data-disabled:line-through outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'

export const listDetailDetailClassName =
  'min-w-0 flex-[2] space-y-3 p-4 @max-sm/list-detail:group-data-[view=list]/list-detail:hidden'

export const listDetailTitleClassName =
  'rounded-sm text-base font-semibold outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'

export const listDetailBackClassName = '@sm/list-detail:hidden motion-reduce:transition-none'

export const listDetailEmptyClassName = 'py-6 text-center'
