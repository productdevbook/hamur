// shadcn base-vega `breadcrumb` (packages/ui/test/fixtures/shadcn/breadcrumb.json, fetched 2026-11-05).
// shadcn's `cn-rtl-flip` placeholder on the separator's chevron is written as `rtl:rotate-180`,
// what its CLI writes for it in an app with RTL support.

export const breadcrumbListClassName =
  'flex flex-wrap items-center gap-1.5 text-sm wrap-break-word text-muted-foreground sm:gap-2.5'

export const breadcrumbItemClassName = 'inline-flex items-center gap-1.5'

export const breadcrumbLinkClassName = 'transition-colors hover:text-foreground'

export const breadcrumbPageClassName = 'font-normal text-foreground'

export const breadcrumbSeparatorClassName = '[&>svg]:size-3.5'

/** The default chevron of `BreadcrumbSeparator`. */
export const breadcrumbSeparatorIconClassName = 'rtl:rotate-180'

export const breadcrumbEllipsisClassName = 'flex size-5 items-center justify-center [&>svg]:size-4'

/** The visually hidden label of `BreadcrumbEllipsis`. */
export const breadcrumbEllipsisLabelClassName = 'sr-only'
