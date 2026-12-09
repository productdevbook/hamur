import { RangeCalendarRoot } from '../../../../src/range-calendar'
import type { PartDef } from '../../renderer'
import { CALENDAR_PARTS, ROOT_OUTPUTS } from '../calendar'

export const RangeCalendar = {
  Root: {
    kind: 'part',
    directive: RangeCalendarRoot,
    tag: 'div',
    outputs: ROOT_OUTPUTS,
  } satisfies PartDef,
  ...CALENDAR_PARTS,
}
