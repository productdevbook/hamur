// No shadcn item: hamur's DatePicker under its component ID, on shadcn's date-picker
// composition (a Popover whose content is `w-auto p-0` around a Calendar, fetched 2026-11-08 from
// the docs page) and its Input Group variant for the field. The Control is the input's box with the
// Trigger inside it as a ghost icon button. The Segment is a native input sized in `ch`, filled
// `primary` while it has focus. The Popup is `popover`'s, the Calendar `calendar`'s (docs/design/log/
// date-picker.md).

export const datePickerControlClassName =
  'flex h-9 w-fit min-w-0 items-center gap-0.5 rounded-md border border-input bg-transparent pr-1 pl-2.5 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 data-disabled:cursor-not-allowed data-disabled:opacity-50 data-invalid:border-destructive data-invalid:focus-within:ring-destructive/20 dark:bg-input/30 dark:data-invalid:border-destructive/50 dark:data-invalid:focus-within:ring-destructive/40'

export const datePickerInputClassName = 'flex min-w-0 flex-1 items-center'

export const datePickerSegmentClassName =
  'm-0 h-6 w-[calc(2ch+4px)] min-w-0 rounded-sm border-0 bg-transparent p-0 text-center tabular-nums caret-transparent outline-hidden selection:bg-transparent placeholder:text-muted-foreground focus:bg-primary focus:text-primary-foreground focus:placeholder:text-primary-foreground data-invalid:text-destructive data-invalid:underline data-invalid:decoration-dashed data-[type=dayPeriod]:w-[calc(3ch+4px)] data-[type=literal]:w-auto data-[type=literal]:px-px data-[type=literal]:text-muted-foreground data-[type=literal]:whitespace-pre data-[type=millisecond]:w-[calc(3ch+4px)] data-[type=year]:w-[calc(4ch+4px)]'

export const datePickerClearClassName = 'data-empty:invisible'

export const datePickerTriggerClassName = 'shrink-0'

export const datePickerPopupClassName = 'w-auto gap-0 p-0'

export const datePickerPresetClassName =
  'justify-start data-selected:bg-muted data-selected:font-medium'

export const datePickerCloseClassName = 'm-3 mt-0 self-end'
