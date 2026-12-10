import { MonthRangePickerRoot } from '../../../../src/month-range-picker'
import type { PartDef } from '../../renderer'
import { ROOT_OUTPUTS } from '../date-picker'
import { DateRangePicker } from '../date-range-picker'

export const MonthRangePicker = {
  ...DateRangePicker,
  Root: {
    kind: 'part',
    directive: MonthRangePickerRoot,
    tag: 'div',
    outputs: ROOT_OUTPUTS,
    noElement: true,
  } satisfies PartDef,
}
