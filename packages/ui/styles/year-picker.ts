// No shadcn item: hamur's own Year Picker and Year Range Picker under their component IDs
// (docs/design/log/month-year-picker.md, the ui items). Their classes are `date-picker`'s,
// copied, as a style module imports only `cva`: the Control is the input's
// box with the Trigger inside it, the Popup `popover`'s, the Calendar `year-calendar`'s.

export const yearPickerControlClassName =
  'flex h-9 w-fit min-w-0 items-center gap-0.5 rounded-md border border-input bg-transparent pr-1 pl-2.5 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 data-disabled:cursor-not-allowed data-disabled:opacity-50 data-invalid:border-destructive data-invalid:focus-within:ring-destructive/20 dark:bg-input/30 dark:data-invalid:border-destructive/50 dark:data-invalid:focus-within:ring-destructive/40'

export const yearPickerInputClassName = 'flex min-w-0 flex-1 items-center'

export const yearPickerSegmentClassName =
  'm-0 h-6 w-[calc(2ch+4px)] min-w-0 rounded-sm border-0 bg-transparent p-0 text-center tabular-nums caret-transparent outline-hidden selection:bg-transparent placeholder:text-muted-foreground focus:bg-primary focus:text-primary-foreground focus:placeholder:text-primary-foreground data-invalid:text-destructive data-invalid:underline data-invalid:decoration-dashed data-[type=literal]:w-auto data-[type=literal]:px-px data-[type=literal]:text-muted-foreground data-[type=literal]:whitespace-pre data-[type=year]:w-[calc(4ch+4px)]'

export const yearPickerClearClassName = 'data-empty:invisible'

export const yearPickerTriggerClassName = 'shrink-0'

export const yearPickerPopupClassName = 'w-auto gap-0 p-0'

export const yearPickerPresetClassName =
  'justify-start data-selected:bg-muted data-selected:font-medium'

export const yearPickerCloseClassName = 'm-3 mt-0 self-end'
