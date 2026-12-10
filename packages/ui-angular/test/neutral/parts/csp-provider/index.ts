import { CSPProvider as CSPProviderDirective } from '../../../../src/csp-provider'
import type { PartDef } from '../../renderer'

export const CSPProvider = {
  kind: 'part',
  directive: CSPProviderDirective,
  tag: 'div',
  outputs: {},
  noElement: true,
} satisfies PartDef
