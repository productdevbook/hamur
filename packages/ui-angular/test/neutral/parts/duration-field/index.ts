import { DurationFieldRoot } from '../../../../src/duration-field'
import type { PartDef } from '../../renderer'
import { DATE_FIELD_PARTS, ROOT_OUTPUTS } from '../date-field'

export const DurationField = {
  Root: {
    kind: 'part',
    directive: DurationFieldRoot,
    tag: 'div',
    outputs: ROOT_OUTPUTS,
  } satisfies PartDef,
  ...DATE_FIELD_PARTS,
}
