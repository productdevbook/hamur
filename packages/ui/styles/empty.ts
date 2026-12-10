import { cva } from 'class-variance-authority'

// shadcn base-vega `empty` (packages/ui/test/fixtures/shadcn/empty.json, fetched 2026-11-05). shadcn's
// `cn-font-heading` placeholder on the title is left out, as in Dialog.

export const emptyClassName =
  'flex w-full min-w-0 flex-1 flex-col items-center justify-center gap-4 rounded-lg border-dashed p-12 text-center text-balance'

export const emptyHeaderClassName = 'flex max-w-sm flex-col items-center gap-2'

export const emptyMediaVariants = cva(
  'mb-2 flex shrink-0 items-center justify-center [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-transparent',
        icon: "flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground [&_svg:not([class*='size-'])]:size-6",
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

export const emptyTitleClassName = 'text-lg font-medium tracking-tight'

export const emptyDescriptionClassName =
  'text-sm/relaxed text-muted-foreground [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary'

export const emptyContentClassName =
  'flex w-full max-w-sm min-w-0 flex-col items-center gap-4 text-sm text-balance'
