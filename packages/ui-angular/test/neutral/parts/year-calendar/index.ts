import { YearCalendarRoot } from '../../../../src/year-calendar'
import type { PartDef } from '../../renderer'
import { UNIT_CALENDAR_PARTS, ROOT_OUTPUTS } from '../calendar'

export const YearCalendar = {
  Root: {
    kind: 'part',
    directive: YearCalendarRoot,
    tag: 'div',
    outputs: ROOT_OUTPUTS,
  } satisfies PartDef,
  ...UNIT_CALENDAR_PARTS,
}
