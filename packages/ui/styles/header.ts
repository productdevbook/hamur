export const headerClassName =
  'sticky top-[calc(var(--sticky-offset,0px)-var(--header-static-height,0px))] z-20 w-full min-h-(--header-expanded-height) text-sm text-foreground data-stuck:shadow-sm'

export const headerRowClassName =
  'flex min-h-14 flex-wrap items-center justify-between gap-3 border-b bg-background px-4 py-3 text-foreground data-compact:min-h-10 data-compact:py-1 data-shifted:-translate-y-(--header-row-shift) motion-safe:transition-transform [&_a]:inline-flex [&_a]:min-h-7 [&_a]:items-center [&_a]:rounded-sm [&_a]:hover:underline [&_a]:focus-visible:outline-2 [&_a]:focus-visible:outline-ring [&_a]:focus-visible:ring-2 [&_a]:focus-visible:ring-foreground'
