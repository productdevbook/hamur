// No shadcn item: hamur's TimePicker under its component ID. The Control, segments, Clear, Trigger
// and Preset are `date-picker`'s (`styles/date-picker.ts`); the Popup is `popover`'s around a List
// or Columns of times, with `listbox`'s rows and `select`'s selected row.

export const timePickerPopupClassName = 'w-auto gap-2 p-1.5'

export const timePickerListClassName =
  'flex max-h-60 w-44 flex-col gap-0.5 overflow-y-auto overscroll-contain outline-hidden'

export const timePickerOptionClassName =
  "relative flex min-h-8 w-full cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm tabular-nums outline-hidden select-none hover:bg-accent hover:text-accent-foreground data-highlighted:bg-accent data-highlighted:text-accent-foreground data-selected:bg-primary data-selected:font-medium data-selected:text-primary-foreground data-selected:after:ms-auto data-selected:after:content-['✓'] data-selected:hover:bg-primary/90 data-selected:hover:text-primary-foreground data-selected:data-highlighted:bg-primary/90 data-selected:data-highlighted:text-primary-foreground data-unavailable:cursor-not-allowed data-unavailable:text-muted-foreground data-unavailable:line-through data-unavailable:hover:bg-transparent data-unavailable:hover:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset in-data-[type]:justify-center in-data-[type]:data-selected:after:ms-0 forced-colors:data-selected:outline-1 forced-colors:data-selected:-outline-offset-1 forced-colors:data-selected:outline-solid forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-solid"

export const timePickerColumnsClassName = 'flex gap-1'

export const timePickerColumnClassName =
  'flex max-h-56 w-16 flex-col gap-0.5 overflow-y-auto overscroll-contain outline-hidden'

export const timePickerColumnLabelClassName =
  'px-2 text-center text-xs font-medium text-muted-foreground'

export const timePickerCloseClassName = 'self-end'
