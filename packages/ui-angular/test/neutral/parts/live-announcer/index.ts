import { LiveAnnouncer as LiveAnnouncerDirective } from '../../../../src/live-announcer'
import type { PartDef } from '../../renderer'

export { announce } from '../../../../src/live-announcer'

export const LiveAnnouncer = {
  kind: 'part',
  directive: LiveAnnouncerDirective,
  tag: 'div',
  outputs: {},
} satisfies PartDef
