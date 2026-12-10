import { YearPickerRoot } from '../../../../src/year-picker'
import type { PartDef } from '../../renderer'
import { DatePicker, ROOT_OUTPUTS } from '../date-picker'

export const YearPicker = {
  ...DatePicker,
  Root: {
    kind: 'part',
    directive: YearPickerRoot,
    tag: 'div',
    outputs: ROOT_OUTPUTS,
    noElement: true,
  } satisfies PartDef,
}
