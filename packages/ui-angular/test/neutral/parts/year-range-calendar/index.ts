import { YearRangeCalendarRoot } from '../../../../src/year-range-calendar'
import type { PartDef } from '../../renderer'
import { UNIT_CALENDAR_PARTS, ROOT_OUTPUTS } from '../calendar'

export const YearRangeCalendar = {
  Root: {
    kind: 'part',
    directive: YearRangeCalendarRoot,
    tag: 'div',
    outputs: ROOT_OUTPUTS,
  } satisfies PartDef,
  ...UNIT_CALENDAR_PARTS,
}
