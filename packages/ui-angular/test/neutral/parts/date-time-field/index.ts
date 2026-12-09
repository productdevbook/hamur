import { DateTimeFieldRoot } from '../../../../src/date-time-field'
import type { PartDef } from '../../renderer'
import { DATE_FIELD_PARTS, ROOT_OUTPUTS } from '../date-field'

export const DateTimeField = {
  Root: {
    kind: 'part',
    directive: DateTimeFieldRoot,
    tag: 'div',
    outputs: ROOT_OUTPUTS,
  } satisfies PartDef,
  ...DATE_FIELD_PARTS,
}
