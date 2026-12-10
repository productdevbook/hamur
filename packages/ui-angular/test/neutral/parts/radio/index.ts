import { RadioIndicator, RadioRoot } from '../../../../src/radio'
import type { PartDef } from '../../renderer'

export const Radio = {
  Root: { kind: 'part', directive: RadioRoot, tag: 'span', outputs: {} } satisfies PartDef,
  Indicator: {
    kind: 'part',
    directive: RadioIndicator,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
}
