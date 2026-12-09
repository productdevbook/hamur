/** Present when the date is selected (every date of a selected range). */
export const selected = 'data-selected'
/** Present on today's date. */
export const today = 'data-today'
/** Present when the date cannot be focused or chosen: before `min`, after `max`, or disabled. */
export const disabled = 'data-disabled'
/** Present when the date can be focused but not chosen (`isDateUnavailable`). */
export const unavailable = 'data-unavailable'
/** Present on a date that belongs to the previous or the next month. */
export const outsideMonth = 'data-outside-month'
/** Present on a date of the locale's weekend. */
export const weekend = 'data-weekend'
/** Present when the date has focus. */
export const highlighted = 'data-highlighted'
/** Range: present on the first date of the selected range. */
export const rangeStart = 'data-range-start'
/** Range: present on the last date of the selected range. */
export const rangeEnd = 'data-range-end'
/** Range: present on a date between the ends of the selected range. */
export const inRange = 'data-in-range'
/** Range: present on the dates of the pending range (anchor to hovered or focused date). */
export const preview = 'data-preview'
/** Range: present on the first date of the pending range. */
export const previewStart = 'data-preview-start'
/** Range: present on the last date of the pending range. */
export const previewEnd = 'data-preview-end'
