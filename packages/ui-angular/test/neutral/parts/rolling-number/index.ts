import { RollingNumber as Directive } from '../../../../src/rolling-number'
import type { PartDef } from '../../renderer'

export const RollingNumber = {
  kind: 'part',
  directive: Directive,
  tag: 'span',
  outputs: {},
} satisfies PartDef
