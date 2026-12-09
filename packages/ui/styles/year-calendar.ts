// No shadcn item: hamur's own Year Calendar under its component ID (docs/design/log/
// month-year-picker.md, the ui items). One page of years under `calendar`'s header: the previous
// and next buttons at the ends, the heading between them. The Cell is the focus holder and carries
// the range band and the focus ring; the Year inside it is the face (`buttonVariants` ghost, applied
// by the component): filled `primary` while selected, a bar under the current year, struck through
// while unavailable.

export const yearCalendarClassName =
  'group/year-calendar w-fit bg-background p-3 in-data-[slot=card-content]:bg-transparent in-data-[slot=popover-content]:bg-transparent in-data-[slot=year-picker-popup]:bg-transparent in-data-[slot=year-range-picker-popup]:bg-transparent'

export const yearCalendarPageClassName = 'relative flex flex-col gap-4'

export const yearCalendarNavClassName =
  'absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1'

export const yearCalendarNavButtonClassName = 'size-8 p-0 select-none aria-disabled:opacity-50'

export const yearCalendarNavIconClassName = 'size-4 rtl:rotate-180'

export const yearCalendarHeadingClassName =
  'flex h-8 w-full items-center justify-center px-8 text-sm font-medium select-none'

export const yearCalendarGridClassName = 'w-full border-collapse'

export const yearCalendarRowClassName = 'mt-2 flex w-full first:mt-0'

/** The cell, the focus holder: the range band, the focus ring, the disabled dimming. */
export const yearCalendarCellClassName =
  'relative flex h-9 min-w-14 flex-1 items-center justify-center rounded-md p-0 text-center text-sm outline-hidden select-none focus-visible:z-10 focus-visible:ring-[3px] focus-visible:ring-ring/50 data-disabled:opacity-50 data-preview:bg-muted/60 data-preview:not-data-preview-start:rounded-l-none data-preview:not-data-preview-end:rounded-r-none data-in-range:rounded-none data-in-range:bg-muted data-range-start:bg-muted data-range-start:not-data-range-end:rounded-r-none data-range-end:bg-muted data-range-end:not-data-range-start:rounded-l-none'

/** The Year inside the cell: `buttonVariants` ghost plus these. */
export const yearCalendarYearClassName =
  'relative size-full cursor-pointer rounded-md px-2 font-normal data-selected:not-data-in-range:bg-primary data-selected:not-data-in-range:text-primary-foreground data-selected:not-data-in-range:hover:bg-primary data-selected:not-data-in-range:hover:text-primary-foreground data-in-range:rounded-none data-unavailable:line-through data-disabled:cursor-default data-current:after:absolute data-current:after:bottom-1 data-current:after:left-1/2 data-current:after:h-0.5 data-current:after:w-4 data-current:after:-translate-x-1/2 data-current:after:rounded-full data-current:after:bg-current'
