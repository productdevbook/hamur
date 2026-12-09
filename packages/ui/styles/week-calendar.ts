export const weekCalendarClassName =
  'group/week-calendar w-fit bg-background p-3 [--cell-radius:var(--radius-md)] [--cell-size:--spacing(8)] in-data-[slot=card-content]:bg-transparent in-data-[slot=popover-content]:bg-transparent in-data-[slot=week-picker-popup]:bg-transparent'

export const weekCalendarMonthsClassName = 'relative flex flex-col gap-4'

export const weekCalendarNavClassName =
  'absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1'

export const weekCalendarNavButtonClassName =
  'size-(--cell-size) p-0 select-none aria-disabled:opacity-50'

export const weekCalendarNavIconClassName = 'size-4 rtl:rotate-180'

export const weekCalendarMonthClassName = 'flex w-full flex-col gap-4'

export const weekCalendarHeadingClassName =
  'flex h-(--cell-size) w-full items-center justify-center px-(--cell-size) text-sm font-medium select-none'

export const weekCalendarGridClassName = 'w-full border-collapse'

export const weekCalendarWeekdaysClassName = 'flex'

export const weekCalendarWeekNumberHeaderCellClassName =
  'w-(--cell-size) shrink-0 rounded-(--cell-radius) text-[0.8rem] font-normal text-muted-foreground select-none'

export const weekCalendarWeekdayClassName =
  'flex-1 rounded-(--cell-radius) text-[0.8rem] font-normal text-muted-foreground select-none'

export const weekCalendarRowClassName =
  'mt-2 flex w-full cursor-pointer rounded-(--cell-radius) outline-hidden select-none hover:not-data-selected:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 data-selected:bg-primary data-selected:text-primary-foreground data-disabled:pointer-events-none data-disabled:opacity-50 data-unavailable:cursor-default'

export const weekCalendarWeekNumberClassName =
  'relative flex size-(--cell-size) shrink-0 items-center justify-center text-[0.8rem] font-normal text-muted-foreground tabular-nums data-selected:text-primary-foreground data-current:after:absolute data-current:after:inset-x-2.5 data-current:after:bottom-1 data-current:after:h-0.5 data-current:after:rounded-full data-current:not-data-selected:after:bg-primary data-current:data-selected:after:bg-primary-foreground'

export const weekCalendarCellClassName =
  'flex aspect-square h-(--cell-size) w-full min-w-(--cell-size) flex-1 items-center justify-center p-0 text-center text-sm select-none data-outside-month:not-data-selected:text-muted-foreground data-outside-month:data-selected:text-primary-foreground/70 data-today:not-data-selected:rounded-(--cell-radius) data-today:not-data-selected:bg-muted data-today:not-data-selected:text-foreground data-unavailable:line-through'

export const weekCalendarDayClassName = 'leading-none tabular-nums'
