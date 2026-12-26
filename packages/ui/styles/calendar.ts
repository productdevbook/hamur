// shadcn base-vega `calendar` (packages/ui/test/fixtures/shadcn/calendar.json, fetched 2026-11-08) on Base UI
// Next's Calendar. base-vega styles react-day-picker's class slots; here each slot is a part and the
// state is read from the data attributes the parts write: the Cell, the focus holder, carries the
// range band and the focus, the Day inside it is the button-like face (`buttonVariants` ghost icon,
// applied by the component). In a range, `data-selected` also covers the days between the ends,
// which `data-in-range` marks, so the filled face is `data-selected` without `data-in-range`.

export const calendarClassName =
  'group/calendar w-fit bg-background p-3 [--cell-radius:var(--radius-md)] [--cell-size:--spacing(8)] in-data-[slot=card-content]:bg-transparent in-data-[slot=popover-content]:bg-transparent in-data-[slot=date-picker-popup]:bg-transparent in-data-[slot=date-range-picker-popup]:bg-transparent'

export const calendarMonthsClassName = 'relative flex flex-col gap-4 md:flex-row'

export const calendarNavClassName =
  'absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1'

export const calendarNavButtonClassName =
  'size-(--cell-size) p-0 select-none aria-disabled:opacity-50'

export const calendarNavIconClassName = 'size-4 rtl:rotate-180'

export const calendarMonthClassName = 'flex w-full flex-col gap-4'

export const calendarHeadingClassName =
  'flex h-(--cell-size) w-full items-center justify-center px-(--cell-size) text-sm font-medium select-none'

export const calendarGridClassName = 'w-full border-collapse'

export const calendarWeekdaysClassName = 'flex'

export const calendarWeekdayClassName =
  'flex-1 rounded-(--cell-radius) text-[0.8rem] font-normal text-muted-foreground select-none'

export const calendarWeekClassName = 'mt-2 flex w-full'

/** The cell: the band of a range, the today ground, the dimmed outside and disabled days. */
export const calendarCellClassName =
  'group/day relative aspect-square h-full w-full p-0 text-center outline-hidden select-none aria-hidden:invisible data-today:not-data-selected:rounded-(--cell-radius) data-today:not-data-selected:bg-muted data-today:not-data-selected:text-foreground data-outside-month:text-muted-foreground data-outside-month:aria-selected:text-muted-foreground data-disabled:text-muted-foreground data-disabled:opacity-50 data-unavailable:text-muted-foreground data-unavailable:opacity-50 data-preview:bg-muted/60 data-preview-start:rounded-l-(--cell-radius) data-preview-end:rounded-r-(--cell-radius) data-range-start:relative data-range-start:isolate data-range-start:z-0 data-range-start:rounded-l-(--cell-radius) data-range-start:bg-muted data-range-start:after:absolute data-range-start:after:inset-y-0 data-range-start:after:right-0 data-range-start:after:w-4 data-range-start:after:bg-muted data-range-end:relative data-range-end:isolate data-range-end:z-0 data-range-end:rounded-r-(--cell-radius) data-range-end:bg-muted data-range-end:after:absolute data-range-end:after:inset-y-0 data-range-end:after:left-0 data-range-end:after:w-4 data-range-end:after:bg-muted data-in-range:rounded-none [&:first-child[data-selected]>*]:rounded-l-(--cell-radius) [&:last-child[data-selected]>*]:rounded-r-(--cell-radius)'

/** The day inside the cell: `buttonVariants` ghost icon plus these. */
export const calendarDayClassName =
  'relative isolate z-10 flex aspect-square size-auto w-full min-w-(--cell-size) cursor-pointer flex-col gap-1 border-0 leading-none font-normal group-focus-visible/day:z-10 group-focus-visible/day:border-ring group-focus-visible/day:ring-[3px] group-focus-visible/day:ring-ring/50 data-selected:not-data-in-range:bg-primary data-selected:not-data-in-range:text-primary-foreground data-range-start:rounded-(--cell-radius) data-range-end:rounded-(--cell-radius) data-in-range:rounded-none data-in-range:bg-muted data-in-range:text-foreground data-unavailable:line-through data-disabled:pointer-events-none dark:hover:text-foreground [&>span]:text-xs [&>span]:opacity-70'

// The month and year views (docs/design/log/month-year-picker.md, row 105), drawn with `views` on
// `CalendarContent`. The heading and the ViewTrigger share the caption; the trigger's chevron turns
// over while a month or year grid shows.

export const calendarCaptionClassName =
  'flex h-(--cell-size) w-full items-center justify-center gap-1 px-(--cell-size)'

export const calendarCaptionHeadingClassName = 'text-sm font-medium select-none'

/** The ViewTrigger: `buttonVariants` ghost `icon-sm` plus these. */
export const calendarViewTriggerClassName =
  'relative size-(--cell-size) [&_svg]:transition-transform not-data-[view=day]:[&_svg]:rotate-180'

export const calendarPeriodRowClassName = 'mt-2 flex w-full first:mt-0'

/** The month or year cell, the focus holder: the range band, the focus ring, the disabled dimming. */
export const calendarPeriodCellClassName =
  'relative flex h-9 min-w-14 flex-1 items-center justify-center rounded-md p-0 text-center text-sm outline-hidden select-none focus-visible:z-10 focus-visible:ring-[3px] focus-visible:ring-ring/50 data-disabled:opacity-50 data-preview:bg-muted/60 data-preview:not-data-preview-start:rounded-l-none data-preview:not-data-preview-end:rounded-r-none data-in-range:rounded-none data-in-range:bg-muted data-range-start:bg-muted data-range-start:not-data-range-end:rounded-r-none data-range-end:bg-muted data-range-end:not-data-range-start:rounded-l-none'

/** The Month or Year inside the cell: `buttonVariants` ghost plus these. */
export const calendarPeriodClassName =
  'relative size-full cursor-pointer rounded-md px-2 font-normal data-selected:not-data-in-range:bg-primary data-selected:not-data-in-range:text-primary-foreground data-selected:not-data-in-range:hover:bg-primary data-selected:not-data-in-range:hover:text-primary-foreground data-in-range:rounded-none data-unavailable:line-through data-disabled:cursor-default data-current:after:absolute data-current:after:bottom-1 data-current:after:left-1/2 data-current:after:h-0.5 data-current:after:w-4 data-current:after:-translate-x-1/2 data-current:after:rounded-full data-current:after:bg-current data-has-selection:before:absolute data-has-selection:before:bottom-1 data-has-selection:before:left-1/2 data-has-selection:before:size-1 data-has-selection:before:-translate-x-1/2 data-has-selection:before:rounded-full data-has-selection:before:bg-current data-current:data-has-selection:before:bottom-2'
