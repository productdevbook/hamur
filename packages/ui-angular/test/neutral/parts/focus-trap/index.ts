import { FocusTrap as FocusTrapDirective } from '../../../../src/focus-trap'
import type { PartDef } from '../../renderer'

export const FocusTrap = {
  kind: 'part',
  directive: FocusTrapDirective,
  tag: 'div',
  outputs: {
    onActiveChange: ['activeChange', (event) => [event.active, event.details]],
  },
} satisfies PartDef
