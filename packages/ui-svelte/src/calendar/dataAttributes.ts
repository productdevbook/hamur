/** The `data-*` attributes of Calendar and RangeCalendar, shared by both namespaces. */
export const CalendarRootDataAttributes = {
  disabled: 'data-disabled',
  readOnly: 'data-readonly',
  required: 'data-required',
  multiple: 'data-multiple',
  range: 'data-range',
  empty: 'data-empty',
  view: 'data-view',
} as const

export const CalendarDayDataAttributes = {
  selected: 'data-selected',
  today: 'data-today',
  disabled: 'data-disabled',
  unavailable: 'data-unavailable',
  outsideMonth: 'data-outside-month',
  weekend: 'data-weekend',
  highlighted: 'data-highlighted',
  rangeStart: 'data-range-start',
  rangeEnd: 'data-range-end',
  inRange: 'data-in-range',
  preview: 'data-preview',
  previewStart: 'data-preview-start',
  previewEnd: 'data-preview-end',
} as const

export const CalendarCellDataAttributes = {
  ...CalendarDayDataAttributes,
  current: 'data-current',
  hasSelection: 'data-has-selection',
  value: 'data-value',
} as const
