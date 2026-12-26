// shadcn base-vega `dialog` (packages/ui/test/fixtures/shadcn/dialog.json, fetched 2026-11-05). State is
// styled with Base UI's `data-open` and `data-closed`. shadcn's `cn-font-heading` placeholder on
// the title is left out: its CLI resolves it from the style item, which has no heading font here.

export const dialogOverlayClassName =
  'fixed inset-0 isolate z-50 bg-black/10 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0'

export const dialogContentClassName =
  'fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-full overflow-y-auto overscroll-contain max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-6 rounded-xl bg-popover p-6 text-sm text-popover-foreground ring-1 ring-foreground/10 duration-100 outline-none sm:max-w-md data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95'

/** The corner close button of `DialogContent` (a ghost `icon-sm` Button). */
export const dialogContentCloseClassName = 'absolute top-4 right-4'

/** The visually hidden label of the corner close button. */
export const dialogCloseLabelClassName = 'sr-only'

export const dialogHeaderClassName = 'flex flex-col gap-2'

export const dialogFooterClassName = 'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end'

export const dialogTitleClassName = 'leading-none font-medium'

export const dialogDescriptionClassName =
  'text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground'
