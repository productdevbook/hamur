import { addDays, isValidDate, isValidMonth, isValidYear } from '../date'
import {
  getRangeError,
  formatTime,
  parseTime,
  granularityFromStep,
  isValidDateTime,
  isValidTime,
  type DateFieldKind,
} from '../dateField'
import { durationToMilliseconds } from '../duration'
import { REASONS, type ChangeEventDetails } from '../events'

export const temporal = (kind: string) =>
  /^(date|week|year|month|duration|time)(-time)?(-range)?-(field|picker|calendar)$/.test(kind) ||
  ['range-calendar', 'calendar', 'calendar-heatmap', 'availability-grid', 'scheduler'].includes(
    kind,
  )

const codecs = {
  date: isValidDate,
  time: isValidTime,
  datetime: isValidDateTime,
  month: isValidMonth,
  year: isValidYear,
  duration: (value: unknown) => durationToMilliseconds(value) !== null,
}

export function acceptsTemporal(
  kind: string,
  options: Record<string, any>,
  key: string,
  next: any,
) {
  if (key === 'open') return true
  if (key === 'view')
    return (
      !(kind.startsWith('month') && next === 'day') &&
      (!options.views || options.views.includes(next))
    )
  if (key === 'date')
    return isValidDate(next) && !getRangeError('date', next, options.min, options.max)
  if (options.selectionMode === 'none') return false
  if (kind === 'availability-grid')
    return next.every(
      (v: any) =>
        (isValidDate(v.day) || (Number.isInteger(v.day) && v.day >= 0 && v.day <= 6)) &&
        isValidTime(v.start) &&
        isValidTime(v.end) &&
        v.start.length === 5 &&
        v.end.length === 5 &&
        v.start < v.end,
    )
  const accepts = (value: string, anchor: string | null = null) => {
    const unit: DateFieldKind =
      kind.startsWith('date-time') || (kind === 'scheduler' && isValidDateTime(value))
        ? 'datetime'
        : kind.startsWith('month')
          ? 'month'
          : kind.startsWith('year')
            ? 'year'
            : kind.startsWith('time')
              ? 'time'
              : kind.startsWith('duration')
                ? 'duration'
                : 'date'
    if (!codecs[unit](value) || getRangeError(unit, value, options.min, options.max)) return false
    if (unit === 'time' || unit === 'datetime') {
      const time = unit === 'time' ? value : value.slice(11)
      const parsed = parseTime(time)
      if (!parsed || options.isTimeUnavailable?.(time)) return false
      if (
        kind !== 'scheduler' &&
        formatTime(parsed, options.granularity ?? granularityFromStep(options.step)) !== time
      )
        return false
    }
    return !(options.isDateDisabled?.(value) || options.isDateUnavailable?.(value, anchor))
  }
  if (options.multiple)
    return (
      Array.isArray(next) &&
      (!options.required || next.length > 0) &&
      next.every((value) => accepts(value)) &&
      new Set(next).size === next.length
    )
  if (next === null) return !options.required
  if (!kind.includes('range') && kind !== 'scheduler' && options.selectionMode !== 'range')
    return accepts(next)
  const { start, end } = next
  if (!accepts(start)) return 'Choose a valid, available start.'
  if (!accepts(end, start))
    return isValidDate(end)
      ? `Choose another end. ${end} is unavailable.`
      : 'Choose a valid, available end.'
  if (start > end || start.length !== end.length || (kind === 'scheduler' && start === end))
    return 'Choose an end after the start with the same precision.'
  if (
    isValidDate(start) &&
    isValidDate(end) &&
    (options.isDateDisabled || options.isDateUnavailable)
  ) {
    let day = start
    for (let count = 0; day < end; count++) {
      if (count >= 3660) return false
      day = addDays(day, 1)
      if (day !== end && !accepts(day, start))
        return `Choose a range without ${day}. It is unavailable.`
    }
  }
  return true
}

export function commitTemporal(
  kind: string,
  api: Record<string, any>,
  action: string,
  next: unknown,
  details: ChangeEventDetails,
) {
  if (kind === 'week-picker') return api.pick(next, details)
  if (kind.endsWith('-picker')) return api[action](next, details)
  const params = api.controller.getParams()
  if (kind === 'scheduler') return params[action](next, details)
  if (kind.endsWith('-field')) return params.commit(next, details)
  if (kind === 'availability-grid') return params.setValue(next, REASONS.none, details.event)
  return action === 'setView'
    ? params.setView(next, REASONS.none, details.event)
    : params.commit(next, REASONS.none, details.event)
}
