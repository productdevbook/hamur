import { MonthRangeCalendarRoot } from '../../../../src/month-range-calendar'
import type { PartDef } from '../../renderer'
import { MONTH_CALENDAR_PARTS, ROOT_OUTPUTS } from '../calendar'

export const MonthRangeCalendar = {
  Root: {
    kind: 'part',
    directive: MonthRangeCalendarRoot,
    tag: 'div',
    outputs: ROOT_OUTPUTS,
  } satisfies PartDef,
  ...MONTH_CALENDAR_PARTS,
}
