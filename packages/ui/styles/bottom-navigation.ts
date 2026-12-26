export const bottomNavigationClassName =
  'sticky bottom-0 z-10 w-full border-t bg-background pb-[env(safe-area-inset-bottom)] text-foreground motion-safe:transition-transform data-collapsed:translate-y-full data-keyboard-open:translate-y-full focus-within:translate-y-0'

export const bottomNavigationListClassName = 'flex items-stretch gap-1 p-2'

export const bottomNavigationItemClassName = 'min-w-0 flex-1'

export const bottomNavigationLinkClassName =
  'grid min-h-14 place-content-center justify-items-center gap-y-1 rounded-lg px-1 text-center hover:bg-muted outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'

export const bottomNavigationIconClassName =
  'col-start-1 row-start-1 flex h-7 w-14 items-center justify-center rounded-full data-active:bg-primary data-active:text-primary-foreground [&_svg]:size-5'

export const bottomNavigationLabelClassName = 'col-start-1 row-start-2 text-xs font-medium data-active:font-bold'

export const bottomNavigationBadgeClassName =
  'relative col-start-1 row-start-1 -mt-1 min-w-5 self-start justify-self-center ms-8 rounded-full border border-background bg-primary px-1 text-xs font-semibold text-primary-foreground'
