import { YearRangePickerRoot } from '../../../../src/year-range-picker'
import type { PartDef } from '../../renderer'
import { ROOT_OUTPUTS } from '../date-picker'
import { DateRangePicker } from '../date-range-picker'

export const YearRangePicker = {
  ...DateRangePicker,
  Root: {
    kind: 'part',
    directive: YearRangePickerRoot,
    tag: 'div',
    outputs: ROOT_OUTPUTS,
    noElement: true,
  } satisfies PartDef,
}
