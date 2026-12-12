import { TimeRangePickerRoot } from '../../../../src/time-range-picker'
import type { PartDef } from '../../renderer'
import { ROOT_OUTPUTS } from '../date-picker'
import { DateRangePicker } from '../date-range-picker'
import { TIME_PICKER_PARTS } from '../time-picker'

export const TimeRangePicker = {
  ...DateRangePicker,
  ...TIME_PICKER_PARTS,
  Root: {
    kind: 'part',
    directive: TimeRangePickerRoot,
    tag: 'div',
    outputs: ROOT_OUTPUTS,
    noElement: true,
    inputsFirst: true,
  } satisfies PartDef,
}
