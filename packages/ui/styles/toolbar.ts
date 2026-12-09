// No shadcn item: Base UI's Toolbar, with Base UI's ID as slug (BN-331, question 10), styled from
// its base-vega neighbours. The root is `menubar`'s bar (border, padding, shadow) without its
// fixed height, laid out by Base UI's `data-orientation`; buttons and links take `button`'s
// `buttonVariants` (ghost and link, size sm, in react/toolbar.tsx); the input is `input`'s string
// at the buttons' height; the separator is `separator`'s with a small inset.

export const toolbarClassName =
  'group/toolbar flex w-fit items-center gap-1 rounded-md border bg-background p-1 shadow-xs data-[orientation=vertical]:flex-col'

export const toolbarGroupClassName =
  'flex items-center gap-1 group-data-[orientation=vertical]/toolbar:flex-col'

export const toolbarInputClassName =
  'h-8 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40'

export const toolbarSeparatorClassName =
  'shrink-0 bg-border data-[orientation=horizontal]:mx-0.5 data-[orientation=horizontal]:h-px data-[orientation=horizontal]:w-full data-[orientation=vertical]:my-0.5 data-[orientation=vertical]:w-px data-[orientation=vertical]:self-stretch'
