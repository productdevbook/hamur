// No shadcn item: hamur's own Month Calendar under its component ID (docs/design/log/
// month-year-picker.md, the ui items). The header is `calendar`'s: the previous and next buttons at
// the ends, the heading and the ViewTrigger in the caption. The Cell is the focus holder and carries
// the range band and the focus ring; the Month or Year inside it is the face (`buttonVariants`
// ghost, applied by the component): filled `primary` while selected, a bar under the current
// period, a dot under a year that holds the selection, struck through while unavailable.

export const monthCalendarClassName =
  'group/month-calendar w-fit bg-background p-3 in-data-[slot=card-content]:bg-transparent in-data-[slot=popover-content]:bg-transparent in-data-[slot=month-picker-popup]:bg-transparent in-data-[slot=month-range-picker-popup]:bg-transparent'

export const monthCalendarPagesClassName = 'relative flex flex-col gap-4 md:flex-row'

export const monthCalendarNavClassName =
  'absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1'

export const monthCalendarNavButtonClassName = 'size-8 p-0 select-none aria-disabled:opacity-50'

export const monthCalendarNavIconClassName = 'size-4 rtl:rotate-180'

export const monthCalendarPageClassName = 'flex w-full flex-col gap-4'

export const monthCalendarCaptionClassName =
  'flex h-8 w-full items-center justify-center gap-1 px-8'

export const monthCalendarHeadingClassName = 'text-sm font-medium select-none'

/** The ViewTrigger: `buttonVariants` ghost `icon-sm` plus these. */
export const monthCalendarViewTriggerClassName =
  '[&_svg]:transition-transform data-[view=year]:[&_svg]:rotate-180'

export const monthCalendarGridClassName = 'w-full border-collapse'

export const monthCalendarRowClassName = 'mt-2 flex w-full first:mt-0'

/** The cell, the focus holder: the range band, the focus ring, the disabled dimming. */
export const monthCalendarCellClassName =
  'relative flex h-9 min-w-14 flex-1 items-center justify-center rounded-md p-0 text-center text-sm outline-hidden select-none focus-visible:z-10 focus-visible:ring-[3px] focus-visible:ring-ring/50 data-disabled:opacity-50 data-preview:bg-muted/60 data-preview:not-data-preview-start:rounded-l-none data-preview:not-data-preview-end:rounded-r-none data-in-range:rounded-none data-in-range:bg-muted data-range-start:bg-muted data-range-start:not-data-range-end:rounded-r-none data-range-end:bg-muted data-range-end:not-data-range-start:rounded-l-none'

/** The Month or Year inside the cell: `buttonVariants` ghost plus these. */
export const monthCalendarPeriodClassName =
  'relative size-full cursor-pointer rounded-md px-2 font-normal data-selected:not-data-in-range:bg-primary data-selected:not-data-in-range:text-primary-foreground data-selected:not-data-in-range:hover:bg-primary data-selected:not-data-in-range:hover:text-primary-foreground data-in-range:rounded-none data-unavailable:line-through data-disabled:cursor-default data-current:after:absolute data-current:after:bottom-1 data-current:after:left-1/2 data-current:after:h-0.5 data-current:after:w-4 data-current:after:-translate-x-1/2 data-current:after:rounded-full data-current:after:bg-current data-has-selection:before:absolute data-has-selection:before:bottom-1 data-has-selection:before:left-1/2 data-has-selection:before:size-1 data-has-selection:before:-translate-x-1/2 data-has-selection:before:rounded-full data-has-selection:before:bg-current data-current:data-has-selection:before:bottom-2'
