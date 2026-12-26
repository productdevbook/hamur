export const availabilityGridClassName = 'max-w-full overflow-x-auto rounded-lg border p-2 text-sm'

export const availabilityGridCaptionClassName = 'pb-2 text-start font-medium'

export const availabilityGridGridClassName =
  'w-full border-separate border-spacing-0.5 tabular-nums'

export const availabilityGridGridHeaderClassName = 'text-xs'

export const availabilityGridGridBodyClassName = 'text-sm'

export const availabilityGridGridRowClassName = 'h-8'

export const availabilityGridDayHeaderClassName =
  'min-w-10 px-1 text-center font-medium [&>button]:min-h-6 [&>button]:min-w-6 [&>button]:rounded-sm [&>button]:focus-visible:outline-2 [&>button]:focus-visible:outline-ring'

export const availabilityGridTimeHeaderClassName =
  'whitespace-nowrap pe-2 text-end text-xs font-normal text-muted-foreground [&>button]:min-h-6 [&>button]:min-w-6 [&>button]:rounded-sm [&>button]:focus-visible:outline-2 [&>button]:focus-visible:outline-ring'

export const availabilityGridCellClassName =
  'size-8 cursor-pointer rounded-sm border bg-muted outline-none data-[level]:bg-[color-mix(in_oklab,var(--primary)_calc(var(--availability-grid-level)*18%),var(--background))] data-selected:bg-primary! data-selected:text-primary-foreground data-partial:border-dashed data-partial:border-primary data-unavailable:cursor-not-allowed data-unavailable:bg-[repeating-linear-gradient(135deg,transparent_0_4px,var(--border)_4px_6px)] data-highlighted:ring-2 data-highlighted:ring-ring focus-visible:outline-2 focus-visible:outline-foreground data-[preview=add]:bg-primary/80 data-[preview=remove]:bg-muted!'

export const availabilityGridActiveCellClassName = 'mt-1 min-h-5 text-xs text-muted-foreground'

export const availabilityGridLegendClassName = 'mt-2 flex flex-wrap items-center gap-2 text-xs'

export const availabilityGridLegendItemClassName =
  'flex items-center gap-1 before:size-3 before:rounded-sm before:border before:bg-[color-mix(in_oklab,var(--primary)_calc(var(--availability-grid-level)*18%),var(--background))]'
