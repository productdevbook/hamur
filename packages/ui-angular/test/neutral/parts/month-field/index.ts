import { MonthFieldRoot } from '../../../../src/month-field'
import type { PartDef } from '../../renderer'
import { DATE_FIELD_PARTS, ROOT_OUTPUTS } from '../date-field'

export const MonthField = {
  Root: {
    kind: 'part',
    directive: MonthFieldRoot,
    tag: 'div',
    outputs: ROOT_OUTPUTS,
  } satisfies PartDef,
  ...DATE_FIELD_PARTS,
}
