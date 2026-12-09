export const WeekCalendarRootDataAttributes = {
  disabled: 'data-disabled',
  readOnly: 'data-readonly',
  required: 'data-required',
  empty: 'data-empty',
} as const

export const WeekCalendarRowDataAttributes = {
  selected: 'data-selected',
  current: 'data-current',
  disabled: 'data-disabled',
  unavailable: 'data-unavailable',
  highlighted: 'data-highlighted',
  value: 'data-value',
  week: 'data-week',
  weekYear: 'data-week-year',
} as const

export const WeekCalendarWeekNumberDataAttributes = {
  selected: 'data-selected',
  current: 'data-current',
  disabled: 'data-disabled',
  unavailable: 'data-unavailable',
} as const

export const WeekCalendarCellDataAttributes = {
  selected: 'data-selected',
  today: 'data-today',
  disabled: 'data-disabled',
  unavailable: 'data-unavailable',
  outsideMonth: 'data-outside-month',
  weekend: 'data-weekend',
  value: 'data-value',
} as const

export const WeekCalendarDayDataAttributes = WeekCalendarCellDataAttributes
