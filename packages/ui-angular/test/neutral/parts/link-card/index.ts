import { LinkCardLink, LinkCardRoot } from '../../../../src/link-card'
import type { PartDef } from '../../renderer'

export const LinkCard = {
  Root: {
    kind: 'part',
    directive: LinkCardRoot,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Link: {
    kind: 'part',
    directive: LinkCardLink,
    tag: 'a',
    outputs: {},
  } satisfies PartDef,
}
