import { RadioGroup as RadioGroupDirective } from '../../../../src/radio-group'
import type { PartDef } from '../../renderer'

export const RadioGroup = {
  kind: 'part',
  directive: RadioGroupDirective,
  tag: 'div',
  outputs: {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
  },
} satisfies PartDef
