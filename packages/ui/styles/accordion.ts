// shadcn base-vega `accordion` (packages/ui/test/fixtures/shadcn/accordion.json, fetched 2026-11-06), a Base
// UI Accordion. The panel's `animate-accordion-down`/`-up` are tw-animate-css utilities, kept as
// base-vega has them; their keyframes come from `theme-neutral` (tokens/base.css), which reads
// Base UI's `--accordion-panel-height` as shadcn's `shadcn/tailwind.css` does.

export const accordionClassName = 'flex w-full flex-col'

export const accordionItemClassName = 'not-last:border-b'

export const accordionHeaderClassName = 'flex'

export const accordionTriggerClassName =
  'group/accordion-trigger relative flex flex-1 items-start justify-between rounded-md border border-transparent py-4 text-left text-sm font-medium transition-all outline-none hover:underline focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:after:border-ring aria-disabled:pointer-events-none aria-disabled:opacity-50 **:data-[slot=accordion-trigger-icon]:ml-auto **:data-[slot=accordion-trigger-icon]:size-4 **:data-[slot=accordion-trigger-icon]:text-muted-foreground'

/** The chevron shown while the item is closed. */
export const accordionTriggerIconClassName =
  'pointer-events-none shrink-0 group-aria-expanded/accordion-trigger:hidden'

/** The chevron shown while the item is open. */
export const accordionTriggerOpenIconClassName =
  'pointer-events-none hidden shrink-0 group-aria-expanded/accordion-trigger:inline'

export const accordionContentClassName =
  'overflow-hidden text-sm data-open:animate-accordion-down data-closed:animate-accordion-up'

/** The panel's inner `<div>`, which takes `className` (as in base-vega). */
export const accordionContentInnerClassName =
  'h-(--accordion-panel-height) pt-0 pb-4 data-ending-style:h-0 data-starting-style:h-0 [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground [&_p:not(:last-child)]:mb-4'
