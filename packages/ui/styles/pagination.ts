// shadcn base-vega `pagination` (packages/ui/test/fixtures/shadcn/pagination.json, fetched 2026-11-05). A
// link is a Button (`outline` when active, else `ghost`); shadcn's `cn-rtl-flip` placeholder on the
// chevrons is written as `rtl:rotate-180`, as in Breadcrumb.

export const paginationClassName = 'mx-auto flex w-full justify-center'

export const paginationContentClassName = 'flex items-center gap-1'

export const paginationPreviousClassName = 'pl-2!'

export const paginationNextClassName = 'pr-2!'

/** The chevrons of `PaginationPrevious` and `PaginationNext`. */
export const paginationIconClassName = 'rtl:rotate-180'

/** The "Previous" and "Next" text, shown from the `sm` breakpoint. */
export const paginationLabelClassName = 'hidden sm:block'

export const paginationEllipsisClassName =
  "flex size-9 items-center justify-center [&_svg:not([class*='size-'])]:size-4"

/** The visually hidden label of `PaginationEllipsis`. */
export const paginationEllipsisLabelClassName = 'sr-only'
