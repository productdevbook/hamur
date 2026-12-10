import { TimeFieldRoot } from '../../../../src/time-field'
import type { PartDef } from '../../renderer'
import { DATE_FIELD_PARTS, ROOT_OUTPUTS } from '../date-field'

export const TimeField = {
  Root: {
    kind: 'part',
    directive: TimeFieldRoot,
    tag: 'div',
    outputs: ROOT_OUTPUTS,
  } satisfies PartDef,
  ...DATE_FIELD_PARTS,
}
