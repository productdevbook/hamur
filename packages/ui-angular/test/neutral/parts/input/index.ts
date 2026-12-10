import { Input as InputDirective } from '../../../../src/input'
import type { PartDef } from '../../renderer'

export const Input = {
  kind: 'part',
  directive: InputDirective,
  tag: 'input',
  outputs: {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
  },
} satisfies PartDef
