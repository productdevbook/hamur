import { Separator as SeparatorDirective } from '../../../../src/separator'
import type { PartDef } from '../../renderer'

export const Separator = {
  kind: 'part',
  directive: SeparatorDirective,
  tag: 'div',
  outputs: {},
} satisfies PartDef
