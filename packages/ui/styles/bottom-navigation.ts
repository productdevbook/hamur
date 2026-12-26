export const bottomNavigationClassName =
  'sticky bottom-0 z-10 w-full border-t bg-background pb-[env(safe-area-inset-bottom)] text-foreground motion-safe:transition-transform data-collapsed:translate-y-full data-keyboard-open:translate-y-full focus-within:translate-y-0'

export const bottomNavigationListClassName = 'flex items-stretch gap-1 p-2'

export const bottomNavigationItemClassName = 'min-w-0 flex-1'

export const bottomNavigationLinkClassName =
  'relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg px-1 text-center hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:ring-2 focus-visible:ring-foreground'

export const bottomNavigationIconClassName =
  'relative flex h-7 w-14 items-center justify-center rounded-full data-active:bg-primary data-active:text-primary-foreground [&_svg]:size-5'

export const bottomNavigationLabelClassName = 'text-xs font-medium data-active:font-bold'

export const bottomNavigationBadgeClassName =
  'absolute end-1 top-0 min-w-5 rounded-full border border-background bg-primary px-1 text-xs font-semibold text-primary-foreground'
