import { Toggle as ToggleDirective } from '../../../../src/toggle'
import type { PartDef } from '../../renderer'

export const Toggle = {
  kind: 'part',
  directive: ToggleDirective,
  tag: 'button',
  outputs: {
    onPressedChange: ['pressedChange', (event) => [event.pressed, event.details]],
  },
} satisfies PartDef
