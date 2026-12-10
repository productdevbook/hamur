import { MonthPickerRoot } from '../../../../src/month-picker'
import type { PartDef } from '../../renderer'
import { DatePicker, ROOT_OUTPUTS } from '../date-picker'

export const MonthPicker = {
  ...DatePicker,
  Root: {
    kind: 'part',
    directive: MonthPickerRoot,
    tag: 'div',
    outputs: ROOT_OUTPUTS,
    noElement: true,
  } satisfies PartDef,
}
