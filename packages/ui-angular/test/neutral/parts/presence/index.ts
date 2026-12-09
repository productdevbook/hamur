import { Presence as PresenceDirective } from '../../../../src/presence'
import type { PartDef } from '../../renderer'

export const Presence = {
  kind: 'part',
  directive: PresenceDirective,
  tag: 'div',
  outputs: { onPresentChangeComplete: ['presentChangeComplete', (present) => [present]] },
} satisfies PartDef
