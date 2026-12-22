import { Sticky as StickyDirective } from '../../../../src/sticky'
import type { PartDef } from '../../renderer'

export const Sticky = {
  kind: 'part',
  directive: StickyDirective,
  tag: 'div',
  outputs: {
    onStuckChange: ['stuckChange', (event) => [event.value, event.details]],
    onRevealedChange: ['revealedChange', (event) => [event.value, event.details]],
  },
} satisfies PartDef
