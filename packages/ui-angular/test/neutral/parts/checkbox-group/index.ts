import { CheckboxGroup as CheckboxGroupDirective } from '../../../../src/checkbox-group'
import type { PartDef } from '../../renderer'

export const CheckboxGroup = {
  kind: 'part',
  directive: CheckboxGroupDirective,
  tag: 'div',
  outputs: {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
  },
} satisfies PartDef
