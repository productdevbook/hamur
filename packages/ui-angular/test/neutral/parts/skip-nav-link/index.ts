import { SkipNavLink as SkipNavLinkDirective } from '../../../../src/skip-nav-link'
import type { PartDef } from '../../renderer'

export const SkipNavLink = {
  kind: 'part',
  directive: SkipNavLinkDirective,
  tag: 'a',
  outputs: {},
} satisfies PartDef
