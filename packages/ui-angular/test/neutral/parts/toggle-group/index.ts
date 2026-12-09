import { ToggleGroup as ToggleGroupDirective } from '../../../../src/toggle-group'
import type { PartDef } from '../../renderer'

export const ToggleGroup = {
  kind: 'part',
  directive: ToggleGroupDirective,
  tag: 'div',
  outputs: {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
  },
} satisfies PartDef
