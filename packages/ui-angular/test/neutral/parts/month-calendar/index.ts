import { MonthCalendarRoot } from '../../../../src/month-calendar'
import type { PartDef } from '../../renderer'
import { MONTH_CALENDAR_PARTS, ROOT_OUTPUTS } from '../calendar'

export const MonthCalendar = {
  Root: {
    kind: 'part',
    directive: MonthCalendarRoot,
    tag: 'div',
    outputs: ROOT_OUTPUTS,
  } satisfies PartDef,
  ...MONTH_CALENDAR_PARTS,
}
