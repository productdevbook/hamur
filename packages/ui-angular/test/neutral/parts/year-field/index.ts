import { YearFieldRoot } from '../../../../src/year-field'
import type { PartDef } from '../../renderer'
import { DATE_FIELD_PARTS, ROOT_OUTPUTS } from '../date-field'

export const YearField = {
  Root: {
    kind: 'part',
    directive: YearFieldRoot,
    tag: 'div',
    outputs: ROOT_OUTPUTS,
  } satisfies PartDef,
  ...DATE_FIELD_PARTS,
}
