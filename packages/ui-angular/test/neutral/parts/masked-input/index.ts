import { conformMaskedInput, formatMaskedInput } from '@hamur/ui-core'
import { MaskedInputGuide, MaskedInputInput, MaskedInputRoot } from '../../../../src/masked-input'
import type { PartDef } from '../../renderer'

export const MaskedInput = {
  Root: {
    kind: 'part',
    directive: MaskedInputRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onValueComplete: ['valueComplete', (event) => [event.value, event.details]],
      onValueInvalid: ['valueInvalid', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Input: {
    kind: 'part',
    directive: MaskedInputInput,
    tag: 'input',
    outputs: {},
  } satisfies PartDef,
  Guide: {
    kind: 'part',
    directive: MaskedInputGuide,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
  format: formatMaskedInput,
  conform: conformMaskedInput,
}
